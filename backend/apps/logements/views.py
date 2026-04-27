import io
import os
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db.models import Sum
from django.utils import timezone
from django.http import HttpResponse
from django.template.loader import render_to_string

from .models import TypeLogement, OptionLogement, Logement, Client, Reservation, Versement
from .serializers import (
    TypeLogementSerializer, OptionLogementSerializer, LogementSerializer,
    ClientSerializer, ReservationListSerializer, ReservationDetailSerializer,
    VersementSerializer,
)
from apps.authentication.permissions import IsAdmin


class TypeLogementViewSet(viewsets.ModelViewSet):
    queryset = TypeLogement.objects.all()
    serializer_class = TypeLogementSerializer
    permission_classes = [IsAuthenticated]
    search_fields = ['nom']
    filterset_fields = ['is_active']

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdmin()]
        return [IsAuthenticated()]


class OptionLogementViewSet(viewsets.ModelViewSet):
    queryset = OptionLogement.objects.all()
    serializer_class = OptionLogementSerializer
    permission_classes = [IsAuthenticated]
    search_fields = ['nom']
    filterset_fields = ['is_active']

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdmin()]
        return [IsAuthenticated()]


class LogementViewSet(viewsets.ModelViewSet):
    queryset = Logement.objects.select_related('type_logement').prefetch_related('options').all()
    serializer_class = LogementSerializer
    permission_classes = [IsAuthenticated]
    search_fields = ['nom', 'type_logement__nom']
    filterset_fields = ['statut', 'is_active', 'type_logement']

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdmin()]
        return [IsAuthenticated()]

    @action(detail=False, methods=['get'], url_path='disponibles')
    def disponibles(self, request):
        """Liste les logements disponibles pour une période donnée."""
        date_arrivee = request.query_params.get('date_arrivee')
        date_depart = request.query_params.get('date_depart')

        qs = Logement.objects.filter(is_active=True, statut='DISPONIBLE').select_related(
            'type_logement'
        ).prefetch_related('options')

        if date_arrivee and date_depart:
            # Exclut logements avec réservations actives qui chevauchent la période
            occupes = Reservation.objects.filter(
                statut__in=['EN_ATTENTE', 'CONFIRMEE', 'EN_COURS'],
                date_arrivee__lt=date_depart,
                date_depart__gt=date_arrivee,
            ).values_list('logement_id', flat=True)
            qs = qs.exclude(id__in=occupes)

        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)


class ClientViewSet(viewsets.ModelViewSet):
    queryset = Client.objects.all()
    serializer_class = ClientSerializer
    permission_classes = [IsAuthenticated]
    search_fields = ['nom', 'prenom', 'telephone', 'email', 'numero_piece']
    filterset_fields = ['nationalite', 'type_piece']


class ReservationViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    search_fields = ['numero', 'client__nom', 'client__prenom', 'client__telephone', 'logement__nom']
    filterset_fields = ['statut', 'logement', 'logement__type_logement']

    def get_queryset(self):
        qs = Reservation.objects.select_related(
            'logement__type_logement', 'client', 'created_by'
        ).prefetch_related('versements')
        annee = self.request.query_params.get('annee')
        mois = self.request.query_params.get('mois')
        if annee:
            qs = qs.filter(date_arrivee__year=annee)
        if mois:
            qs = qs.filter(date_arrivee__month=mois)
        return qs

    def get_serializer_class(self):
        if self.action in ['retrieve', 'create', 'update', 'partial_update']:
            return ReservationDetailSerializer
        return ReservationListSerializer

    def destroy(self, request, *args, **kwargs):
        reservation = self.get_object()
        if reservation.statut in ['EN_COURS', 'TERMINEE']:
            return Response(
                {'detail': 'Impossible de supprimer une réservation en cours ou terminée.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if reservation.versements.exists():
            return Response(
                {'detail': 'Impossible de supprimer une réservation ayant des versements.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        reservation.delete()
        return Response({'detail': 'Réservation supprimée.'}, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='stats')
    def stats(self, request):
        """Statistiques globales des réservations."""
        annee = request.query_params.get('annee', timezone.now().year)
        mois = request.query_params.get('mois')

        qs = Reservation.objects.filter(date_arrivee__year=annee)
        if mois:
            qs = qs.filter(date_arrivee__month=mois)

        total = qs.count()
        par_statut = {
            s: qs.filter(statut=s).count()
            for s, _ in Reservation.STATUT_CHOICES
        }

        versements_qs = Versement.objects.filter(
            reservation__date_arrivee__year=annee
        )
        if mois:
            versements_qs = versements_qs.filter(reservation__date_arrivee__month=mois)

        total_encaisse = versements_qs.aggregate(
            total=Sum('montant')
        )['total'] or 0

        return Response({
            'annee': annee,
            'mois': mois,
            'total_reservations': total,
            'par_statut': par_statut,
            'total_encaisse': total_encaisse,
        })

    @action(detail=True, methods=['patch'], url_path='statut')
    def changer_statut(self, request, pk=None):
        """Change le statut d'une réservation."""
        reservation = self.get_object()
        nouveau_statut = request.data.get('statut')

        if nouveau_statut not in dict(Reservation.STATUT_CHOICES):
            return Response(
                {'detail': 'Statut invalide.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        transitions_valides = {
            'EN_ATTENTE': ['CONFIRMEE', 'ANNULEE'],
            'CONFIRMEE': ['EN_COURS', 'ANNULEE'],
            'EN_COURS': ['TERMINEE', 'ANNULEE'],
            'TERMINEE': [],
            'ANNULEE': [],
        }

        if nouveau_statut not in transitions_valides.get(reservation.statut, []):
            return Response(
                {'detail': f'Transition {reservation.statut} → {nouveau_statut} non autorisée.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Met à jour le statut du logement selon la transition
        if nouveau_statut == 'EN_COURS':
            reservation.logement.statut = 'OCCUPE'
            reservation.logement.save(update_fields=['statut'])
        elif nouveau_statut in ['TERMINEE', 'ANNULEE']:
            reservation.logement.statut = 'DISPONIBLE'
            reservation.logement.save(update_fields=['statut'])

        reservation.statut = nouveau_statut
        reservation.save(update_fields=['statut', 'updated_at'])
        return Response(ReservationDetailSerializer(reservation, context={'request': request}).data)

    @action(detail=True, methods=['get'], url_path=r'recu/(?P<versement_id>\d+)')
    def recu(self, request, pk=None, versement_id=None):
        reservation = self.get_object()
        try:
            versement = reservation.versements.get(pk=versement_id)
        except Versement.DoesNotExist:
            return Response({'detail': 'Versement introuvable.'}, status=404)
        return _generer_recu_pdf(reservation, versement)

    @action(detail=True, methods=['get'], url_path='facture')
    def facture(self, request, pk=None):
        reservation = self.get_object()
        return _generer_facture_pdf(reservation)


def _get_logo_path(params):
    if params.logo:
        return params.logo.path
    return None


def _generer_recu_pdf(reservation, versement):
    from apps.parametres.models import Parametres
    from xhtml2pdf import pisa
    params = Parametres.get()
    logo_path = _get_logo_path(params)
    context = {
        'reservation': reservation,
        'versement': versement,
        'params': params,
        'logo_path': f'file:///{logo_path}'.replace('\\', '/') if logo_path else None,
    }
    html = render_to_string('logements/recu_versement.html', context)
    buf = io.BytesIO()
    pisa.CreatePDF(io.StringIO(html), dest=buf, encoding='utf-8')
    buf.seek(0)
    nom = f'recu_{versement.numero_recu}.pdf'
    response = HttpResponse(buf.read(), content_type='application/pdf')
    response['Content-Disposition'] = f'attachment; filename="{nom}"'
    return response


def _generer_facture_pdf(reservation):
    from apps.parametres.models import Parametres
    from xhtml2pdf import pisa
    params = Parametres.get()
    logo_path = _get_logo_path(params)
    versements = reservation.versements.all().order_by('date_versement')
    options_noms = ', '.join(o.nom for o in reservation.logement.options.all())
    reservation.logement.options_detail = options_noms
    context = {
        'reservation': reservation,
        'versements': versements,
        'params': params,
        'logo_path': f'file:///{logo_path}'.replace('\\', '/') if logo_path else None,
    }
    html = render_to_string('logements/facture_reservation.html', context)
    buf = io.BytesIO()
    pisa.CreatePDF(io.StringIO(html), dest=buf, encoding='utf-8')
    buf.seek(0)
    nom = f'facture_{reservation.numero}.pdf'
    response = HttpResponse(buf.read(), content_type='application/pdf')
    response['Content-Disposition'] = f'attachment; filename="{nom}"'
    return response


class VersementViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = VersementSerializer
    filterset_fields = ['reservation', 'type_versement']
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        return Versement.objects.select_related(
            'reservation__client', 'reservation__logement', 'created_by'
        ).all()

    def destroy(self, request, *args, **kwargs):
        return Response(
            {'detail': 'La suppression d\'un versement n\'est pas autorisée.'},
            status=status.HTTP_405_METHOD_NOT_ALLOWED
        )
