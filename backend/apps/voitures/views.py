import io
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.utils import timezone
from django.http import HttpResponse
from django.template.loader import render_to_string
from django.db.models import Sum

from .models import TypeVoiture, Voiture, Location, VersementLocation, HistoriqueLocation
from .serializers import (
    TypeVoitureSerializer, VoitureSerializer,
    LocationListSerializer, LocationDetailSerializer,
    VersementLocationSerializer, HistoriqueLocationSerializer,
)
from apps.authentication.permissions import IsAdmin


class TypeVoitureViewSet(viewsets.ModelViewSet):
    queryset = TypeVoiture.objects.all()
    serializer_class = TypeVoitureSerializer
    permission_classes = [IsAuthenticated]
    search_fields = ['nom']
    filterset_fields = ['is_active']

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdmin()]
        return [IsAuthenticated()]


class VoitureViewSet(viewsets.ModelViewSet):
    queryset = Voiture.objects.select_related('type_voiture').all()
    serializer_class = VoitureSerializer
    permission_classes = [IsAuthenticated]
    search_fields = ['marque', 'modele', 'immatriculation', 'type_voiture__nom']
    filterset_fields = ['statut', 'is_active', 'type_voiture']

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdmin()]
        return [IsAuthenticated()]

    @action(detail=False, methods=['get'], url_path='disponibles')
    def disponibles(self, request):
        date_depart = request.query_params.get('date_depart')
        date_retour = request.query_params.get('date_retour')

        qs = Voiture.objects.filter(is_active=True, statut='DISPONIBLE').select_related('type_voiture')

        if date_depart and date_retour:
            occupees = Location.objects.filter(
                statut__in=['EN_ATTENTE', 'CONFIRMEE', 'EN_COURS'],
                date_depart__lt=date_retour,
                date_retour__gt=date_depart,
            ).values_list('voiture_id', flat=True)
            qs = qs.exclude(id__in=occupees)

        return Response(VoitureSerializer(qs, many=True).data)


class LocationViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    search_fields = ['numero', 'client__nom', 'client__prenom', 'client__telephone', 'voiture__marque', 'voiture__modele', 'voiture__immatriculation']
    filterset_fields = ['statut', 'voiture', 'voiture__type_voiture']

    def get_queryset(self):
        qs = Location.objects.select_related(
            'voiture__type_voiture', 'client', 'created_by'
        ).prefetch_related('versements')
        p = self.request.query_params
        if p.get('annee'):
            qs = qs.filter(date_depart__year=p['annee'])
        if p.get('mois'):
            qs = qs.filter(date_depart__month=p['mois'])
        if p.get('date_debut'):
            qs = qs.filter(date_retour__gte=p['date_debut'])
        if p.get('date_fin'):
            qs = qs.filter(date_depart__lte=p['date_fin'])
        return qs

    def get_serializer_class(self):
        if self.action in ['retrieve', 'create', 'update', 'partial_update']:
            return LocationDetailSerializer
        return LocationListSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        location = serializer.save()
        HistoriqueLocation.objects.create(
            location=location, action='CREATION',
            description='Location créée', user=request.user,
        )
        headers = self.get_success_headers(serializer.data)
        return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        location = serializer.save()
        HistoriqueLocation.objects.create(
            location=location, action='MODIFICATION',
            description='Location modifiée', user=request.user,
        )
        return Response(serializer.data)

    def destroy(self, request, *args, **kwargs):
        location = self.get_object()
        if location.statut in ['EN_COURS', 'TERMINEE']:
            return Response(
                {'detail': 'Impossible de supprimer une location en cours ou terminée.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if location.versements.exists():
            return Response(
                {'detail': 'Impossible de supprimer une location ayant des versements.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        location.delete()
        return Response({'detail': 'Location supprimée.'}, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='stats')
    def stats(self, request):
        annee = request.query_params.get('annee', timezone.now().year)
        mois = request.query_params.get('mois')

        qs = Location.objects.filter(date_depart__year=annee)
        if mois:
            qs = qs.filter(date_depart__month=mois)

        total = qs.count()
        par_statut = {s: qs.filter(statut=s).count() for s, _ in Location.STATUT_CHOICES}

        vers_qs = VersementLocation.objects.filter(location__date_depart__year=annee)
        if mois:
            vers_qs = vers_qs.filter(location__date_depart__month=mois)
        total_encaisse = vers_qs.aggregate(total=Sum('montant'))['total'] or 0

        return Response({
            'annee': annee, 'mois': mois,
            'total_locations': total,
            'par_statut': par_statut,
            'total_encaisse': total_encaisse,
        })

    @action(detail=True, methods=['patch'], url_path='statut')
    def changer_statut(self, request, pk=None):
        location = self.get_object()
        nouveau_statut = request.data.get('statut')

        if nouveau_statut not in dict(Location.STATUT_CHOICES):
            return Response({'detail': 'Statut invalide.'}, status=status.HTTP_400_BAD_REQUEST)

        transitions_valides = {
            'EN_ATTENTE': ['CONFIRMEE', 'ANNULEE'],
            'CONFIRMEE': ['EN_COURS', 'ANNULEE'],
            'EN_COURS': ['TERMINEE', 'ANNULEE'],
            'TERMINEE': [],
            'ANNULEE': [],
        }

        if nouveau_statut not in transitions_valides.get(location.statut, []):
            return Response(
                {'detail': f'Transition {location.statut} → {nouveau_statut} non autorisée.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if nouveau_statut == 'EN_COURS':
            location.voiture.statut = 'LOUE'
            location.voiture.save(update_fields=['statut'])
        elif nouveau_statut in ['TERMINEE', 'ANNULEE']:
            location.voiture.statut = 'DISPONIBLE'
            location.voiture.save(update_fields=['statut'])

        ancien = dict(Location.STATUT_CHOICES).get(location.statut, location.statut)
        nouveau = dict(Location.STATUT_CHOICES).get(nouveau_statut, nouveau_statut)
        location.statut = nouveau_statut
        location.save(update_fields=['statut', 'updated_at'])
        HistoriqueLocation.objects.create(
            location=location, action='STATUT',
            description=f'Statut : {ancien} → {nouveau}',
            user=request.user,
        )
        return Response(LocationDetailSerializer(location, context={'request': request}).data)

    @action(detail=True, methods=['get'], url_path='historique')
    def historique(self, request, pk=None):
        location = self.get_object()
        qs = location.historique.select_related('user').all()
        return Response(HistoriqueLocationSerializer(qs, many=True).data)

    @action(detail=True, methods=['get'], url_path=r'recu/(?P<versement_id>\d+)')
    def recu(self, request, pk=None, versement_id=None):
        location = self.get_object()
        try:
            versement = location.versements.get(pk=versement_id)
        except VersementLocation.DoesNotExist:
            return Response({'detail': 'Versement introuvable.'}, status=404)
        return _generer_recu_pdf(location, versement)

    @action(detail=True, methods=['get'], url_path='facture')
    def facture(self, request, pk=None):
        location = self.get_object()
        return _generer_facture_pdf(location)


class VersementLocationViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = VersementLocationSerializer
    filterset_fields = ['location', 'type_versement']
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        return VersementLocation.objects.select_related(
            'location__client', 'location__voiture', 'created_by'
        ).all()

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        versement = serializer.save()
        HistoriqueLocation.objects.create(
            location=versement.location, action='VERSEMENT',
            description=f'Versement de {int(versement.montant):,} FCFA ajouté',
            user=request.user,
        )
        headers = self.get_success_headers(serializer.data)
        return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)

    def destroy(self, request, *args, **kwargs):
        return Response(
            {'detail': "La suppression d'un versement n'est pas autorisée."},
            status=status.HTTP_405_METHOD_NOT_ALLOWED
        )


def _get_logo_path(params):
    if params.logo:
        return params.logo.path
    return None


def _generer_recu_pdf(location, versement):
    from apps.parametres.models import Parametres
    from xhtml2pdf import pisa
    params = Parametres.get()
    logo_path = _get_logo_path(params)
    context = {
        'location': location,
        'versement': versement,
        'params': params,
        'logo_path': f'file:///{logo_path}'.replace('\\', '/') if logo_path else None,
    }
    html = render_to_string('voitures/recu_versement_location.html', context)
    buf = io.BytesIO()
    pisa.CreatePDF(io.StringIO(html), dest=buf, encoding='utf-8')
    buf.seek(0)
    nom = f'recu_{versement.numero_recu}.pdf'
    response = HttpResponse(buf.read(), content_type='application/pdf')
    response['Content-Disposition'] = f'attachment; filename="{nom}"'
    return response


def _generer_facture_pdf(location):
    from apps.parametres.models import Parametres
    from xhtml2pdf import pisa
    params = Parametres.get()
    logo_path = _get_logo_path(params)
    versements = location.versements.all().order_by('date_versement')
    context = {
        'location': location,
        'versements': versements,
        'params': params,
        'logo_path': f'file:///{logo_path}'.replace('\\', '/') if logo_path else None,
    }
    html = render_to_string('voitures/facture_location.html', context)
    buf = io.BytesIO()
    pisa.CreatePDF(io.StringIO(html), dest=buf, encoding='utf-8')
    buf.seek(0)
    nom = f'facture_{location.numero}.pdf'
    response = HttpResponse(buf.read(), content_type='application/pdf')
    response['Content-Disposition'] = f'attachment; filename="{nom}"'
    return response
