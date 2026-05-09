from rest_framework import serializers
from .models import TypeVoiture, Voiture, Location, VersementLocation, HistoriqueLocation
from apps.logements.serializers import ClientSerializer


class TypeVoitureSerializer(serializers.ModelSerializer):
    class Meta:
        model = TypeVoiture
        fields = ['id', 'nom', 'is_active', 'created_at']
        read_only_fields = ['id', 'created_at']


class VoitureSerializer(serializers.ModelSerializer):
    type_voiture_nom = serializers.CharField(source='type_voiture.nom', read_only=True)

    class Meta:
        model = Voiture
        fields = [
            'id', 'marque', 'modele', 'immatriculation',
            'type_voiture', 'type_voiture_nom',
            'annee', 'couleur',
            'prix_bobo', 'prix_hors_bobo', 'frais_chauffeur',
            'statut', 'is_active', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class VersementLocationSerializer(serializers.ModelSerializer):
    created_by_nom = serializers.CharField(source='created_by.full_name', read_only=True)

    class Meta:
        model = VersementLocation
        fields = [
            'id', 'location', 'type_versement', 'numero_recu',
            'date_versement', 'montant', 'notes',
            'operation', 'created_by', 'created_by_nom', 'created_at',
        ]
        read_only_fields = ['id', 'numero_recu', 'operation', 'created_by', 'created_at']

    def validate_montant(self, value):
        if value <= 0:
            raise serializers.ValidationError('Le montant doit être supérieur à 0.')
        return value

    def validate(self, data):
        location = data.get('location')
        montant = data.get('montant', 0)
        if location and montant:
            reste = location.reste_a_payer
            if montant > reste:
                raise serializers.ValidationError(
                    f'Le montant ({montant} FCFA) dépasse le reste à payer ({reste} FCFA).'
                )
        return data

    def create(self, validated_data):
        validated_data['created_by'] = self.context['request'].user
        return super().create(validated_data)


class LocationListSerializer(serializers.ModelSerializer):
    client_nom = serializers.CharField(source='client.nom_complet', read_only=True)
    voiture_label = serializers.SerializerMethodField()
    type_voiture = serializers.CharField(source='voiture.type_voiture.nom', read_only=True)
    statut_display = serializers.CharField(source='get_statut_display', read_only=True)
    zone_display = serializers.CharField(source='get_zone_display', read_only=True)
    nombre_jours = serializers.IntegerField(read_only=True)
    prix_jour_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    montant_brut = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    montant_remise = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    montant_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    total_verse = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    reste_a_payer = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = Location
        fields = [
            'id', 'numero', 'voiture', 'voiture_label', 'type_voiture',
            'client', 'client_nom',
            'date_depart', 'date_retour', 'nombre_jours',
            'prix_jour_applique', 'frais_chauffeur_applique', 'prix_jour_total',
            'remise_type', 'remise_valeur', 'montant_brut', 'montant_remise', 'montant_total',
            'total_verse', 'reste_a_payer',
            'zone', 'zone_display', 'avec_chauffeur',
            'statut', 'statut_display', 'created_at',
        ]

    def get_voiture_label(self, obj):
        return f'{obj.voiture.marque} {obj.voiture.modele} ({obj.voiture.immatriculation})'


class LocationDetailSerializer(serializers.ModelSerializer):
    client_detail = ClientSerializer(source='client', read_only=True)
    voiture_detail = VoitureSerializer(source='voiture', read_only=True)
    versements = VersementLocationSerializer(many=True, read_only=True)
    statut_display = serializers.CharField(source='get_statut_display', read_only=True)
    zone_display = serializers.CharField(source='get_zone_display', read_only=True)
    nombre_jours = serializers.IntegerField(read_only=True)
    prix_jour_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    montant_brut = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    montant_remise = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    montant_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    total_verse = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    reste_a_payer = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    created_by_nom = serializers.CharField(source='created_by.full_name', read_only=True)

    class Meta:
        model = Location
        fields = [
            'id', 'numero',
            'voiture', 'voiture_detail',
            'client', 'client_detail',
            'date_depart', 'date_retour', 'nombre_jours',
            'prix_jour_applique', 'frais_chauffeur_applique', 'prix_jour_total',
            'remise_type', 'remise_valeur', 'montant_brut', 'montant_remise', 'montant_total',
            'total_verse', 'reste_a_payer',
            'zone', 'zone_display', 'avec_chauffeur',
            'statut', 'statut_display',
            'notes', 'versements',
            'created_by', 'created_by_nom',
            'created_at', 'updated_at',
        ]
        read_only_fields = [
            'id', 'numero', 'prix_jour_applique', 'frais_chauffeur_applique',
            'created_by', 'created_at', 'updated_at',
        ]

    def validate(self, data):
        date_depart = data.get('date_depart')
        date_retour = data.get('date_retour')
        if date_depart and date_retour and date_retour <= date_depart:
            raise serializers.ValidationError(
                'La date de retour doit être postérieure à la date de départ.'
            )
        voiture = data.get('voiture')
        if voiture and not voiture.is_active:
            raise serializers.ValidationError('Cette voiture est inactive.')
        if voiture and date_depart and date_retour:
            instance_id = self.instance.id if self.instance else None
            chevauchement = Location.objects.filter(
                voiture=voiture,
                statut__in=['EN_ATTENTE', 'CONFIRMEE', 'EN_COURS'],
                date_depart__lt=date_retour,
                date_retour__gt=date_depart,
            )
            if instance_id:
                chevauchement = chevauchement.exclude(id=instance_id)
            if chevauchement.exists():
                raise serializers.ValidationError(
                    'Cette voiture est déjà réservée sur cette période.'
                )
        return data

    def create(self, validated_data):
        validated_data['created_by'] = self.context['request'].user
        voiture = validated_data['voiture']
        zone = validated_data.get('zone', 'BOBO')
        avec_chauffeur = validated_data.get('avec_chauffeur', False)
        validated_data['prix_jour_applique'] = (
            voiture.prix_bobo if zone == 'BOBO' else voiture.prix_hors_bobo
        )
        validated_data['frais_chauffeur_applique'] = voiture.frais_chauffeur if avec_chauffeur else 0
        return super().create(validated_data)


class HistoriqueLocationSerializer(serializers.ModelSerializer):
    user_nom = serializers.CharField(source='user.full_name', read_only=True)
    action_display = serializers.CharField(source='get_action_display', read_only=True)

    class Meta:
        model = HistoriqueLocation
        fields = ['id', 'action', 'action_display', 'description', 'user_nom', 'created_at']
