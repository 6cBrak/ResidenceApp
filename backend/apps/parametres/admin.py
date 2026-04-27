from django.contrib import admin
from .models import Parametres


@admin.register(Parametres)
class ParametresAdmin(admin.ModelAdmin):
    list_display = ['nom_entreprise', 'telephone', 'email', 'updated_at']
    fieldsets = [
        ('Identité', {'fields': ['nom_entreprise', 'slogan', 'logo']}),
        ('Contact', {'fields': ['adresse', 'telephone', 'email', 'site_web']}),
    ]
