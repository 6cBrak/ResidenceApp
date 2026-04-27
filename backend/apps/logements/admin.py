from django.contrib import admin
from .models import TypeLogement, OptionLogement, Logement, Client, Reservation, Versement


@admin.register(TypeLogement)
class TypeLogementAdmin(admin.ModelAdmin):
    list_display = ['nom', 'is_active', 'created_at']
    search_fields = ['nom']
    list_filter = ['is_active']


@admin.register(OptionLogement)
class OptionLogementAdmin(admin.ModelAdmin):
    list_display = ['nom', 'is_active']
    search_fields = ['nom']
    list_filter = ['is_active']


@admin.register(Logement)
class LogementAdmin(admin.ModelAdmin):
    list_display = ['nom', 'type_logement', 'prix_nuit', 'capacite', 'statut', 'is_active']
    search_fields = ['nom', 'type_logement__nom']
    list_filter = ['statut', 'is_active', 'type_logement']
    filter_horizontal = ['options']


@admin.register(Client)
class ClientAdmin(admin.ModelAdmin):
    list_display = ['nom', 'prenom', 'telephone', 'email', 'nationalite', 'created_at']
    search_fields = ['nom', 'prenom', 'telephone', 'email', 'numero_piece']
    list_filter = ['nationalite', 'type_piece']


@admin.register(Reservation)
class ReservationAdmin(admin.ModelAdmin):
    list_display = [
        'numero', 'logement', 'client', 'date_arrivee', 'date_depart',
        'prix_nuit_applique', 'statut', 'created_by', 'created_at',
    ]
    search_fields = ['numero', 'client__nom', 'client__prenom', 'logement__nom']
    list_filter = ['statut', 'logement__type_logement']
    raw_id_fields = ['logement', 'client', 'created_by']


@admin.register(Versement)
class VersementAdmin(admin.ModelAdmin):
    list_display = [
        'numero_recu', 'reservation', 'type_versement',
        'montant', 'date_versement', 'created_by',
    ]
    search_fields = ['numero_recu', 'reservation__numero']
    list_filter = ['type_versement']
    raw_id_fields = ['reservation', 'operation', 'created_by']
