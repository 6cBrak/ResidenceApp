from rest_framework import serializers
from .models import TypeLogement, OptionLogement, Logement, Client, Reservation, Versement, HistoriqueReservation


class TypeLogementSerializer(serializers.ModelSerializer):
    class Meta:
        model = TypeLogement
        fields = ['id', 'nom', 'description', 'is_active', 'created_at']
        read_only_fields = ['id', 'created_at']


class OptionLogementSerializer(serializers.ModelSerializer):
    class Meta:
        model = OptionLogement
        fields = ['id', 'nom', 'is_active']
        read_only_fields = ['id']


class LogementSerializer(serializers.ModelSerializer):
    type_logement_nom = serializers.CharField(source='type_logement.nom', read_only=True)
    options_detail = OptionLogementSerializer(source='options', many=True, read_only=True)
    options = serializers.PrimaryKeyRelatedField(
        many=True, queryset=OptionLogement.objects.all(), required=False
    )

    class Meta:
        model = Logement
        fields = [
            'id', 'nom', 'type_logement', 'type_logement_nom',
            'options', 'options_detail',
            'prix_nuit', 'capacite', 'description',
            'statut', 'is_active', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class ClientSerializer(serializers.ModelSerializer):
    nom_complet = serializers.CharField(read_only=True)

    class Meta:
        model = Client
        fields = [
            'id', 'civilite', 'nom', 'prenom', 'nom_complet',
            'telephone', 'email', 'nationalite',
            'type_piece', 'numero_piece',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'nom_complet', 'created_at', 'updated_at']


class VersementSerializer(serializers.ModelSerializer):
    created_by_nom = serializers.CharField(source='created_by.full_name', read_only=True)
    type_versement_display = serializers.CharField(source='get_type_versement_display', read_only=True)

    class Meta:
        model = Versement
        fields = [
            'id', 'reservation', 'type_versement', 'type_versement_display',
            'numero_recu', 'date_versement', 'montant', 'notes',
            'operation', 'created_by', 'created_by_nom', 'created_at',
        ]
        read_only_fields = ['id', 'numero_recu', 'operation', 'created_by', 'created_at']

    def validate_montant(self, value):
        if value <= 0:
            raise serializers.ValidationError('Le montant doit être supérieur à 0.')
        return value

    def validate(self, data):
        reservation = data.get('reservation')
        montant = data.get('montant', 0)
        if reservation and montant:
            reste = reservation.reste_a_payer
            if montant > reste:
                raise serializers.ValidationError(
                    f'Le montant ({montant} FCFA) dépasse le reste à payer ({reste} FCFA).'
                )
        return data

    def create(self, validated_data):
        validated_data['created_by'] = self.context['request'].user
        return super().create(validated_data)


class ReservationListSerializer(serializers.ModelSerializer):
    client_nom = serializers.CharField(source='client.nom_complet', read_only=True)
    logement_nom = serializers.CharField(source='logement.nom', read_only=True)
    type_logement = serializers.CharField(source='logement.type_logement.nom', read_only=True)
    statut_display = serializers.CharField(source='get_statut_display', read_only=True)
    nombre_nuits = serializers.IntegerField(read_only=True)
    montant_brut = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    montant_remise = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    montant_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    total_verse = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    reste_a_payer = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = Reservation
        fields = [
            'id', 'numero', 'logement', 'logement_nom', 'type_logement',
            'client', 'client_nom',
            'date_arrivee', 'date_depart', 'nombre_nuits',
            'prix_nuit_applique', 'remise_type', 'remise_valeur',
            'montant_brut', 'montant_remise', 'montant_total',
            'total_verse', 'reste_a_payer',
            'statut', 'statut_display',
            'created_at',
        ]


class ReservationDetailSerializer(serializers.ModelSerializer):
    client_detail = ClientSerializer(source='client', read_only=True)
    logement_detail = LogementSerializer(source='logement', read_only=True)
    versements = VersementSerializer(many=True, read_only=True)
    statut_display = serializers.CharField(source='get_statut_display', read_only=True)
    nombre_nuits = serializers.IntegerField(read_only=True)
    montant_brut = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    montant_remise = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    montant_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    total_verse = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    reste_a_payer = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    created_by_nom = serializers.CharField(source='created_by.full_name', read_only=True)

    class Meta:
        model = Reservation
        fields = [
            'id', 'numero',
            'logement', 'logement_detail',
            'client', 'client_detail',
            'date_arrivee', 'date_depart', 'nombre_nuits',
            'prix_nuit_applique', 'remise_type', 'remise_valeur',
            'montant_brut', 'montant_remise', 'montant_total',
            'total_verse', 'reste_a_payer',
            'statut', 'statut_display',
            'notes', 'versements',
            'created_by', 'created_by_nom',
            'created_at', 'updated_at',
        ]
        read_only_fields = [
            'id', 'numero', 'prix_nuit_applique',
            'created_by', 'created_at', 'updated_at',
        ]

    def validate(self, data):
        date_arrivee = data.get('date_arrivee')
        date_depart = data.get('date_depart')
        if date_arrivee and date_depart and date_depart <= date_arrivee:
            raise serializers.ValidationError(
                'La date de départ doit être postérieure à la date d\'arrivée.'
            )
        logement = data.get('logement')
        if logement and not logement.is_active:
            raise serializers.ValidationError('Ce logement est inactif.')
        # Vérifie chevauchement de réservations
        if logement and date_arrivee and date_depart:
            instance_id = self.instance.id if self.instance else None
            chevauchement = Reservation.objects.filter(
                logement=logement,
                statut__in=['EN_ATTENTE', 'CONFIRMEE', 'EN_COURS'],
                date_arrivee__lt=date_depart,
                date_depart__gt=date_arrivee,
            )
            if instance_id:
                chevauchement = chevauchement.exclude(id=instance_id)
            if chevauchement.exists():
                raise serializers.ValidationError(
                    'Ce logement est déjà réservé sur cette période.'
                )
        return data

    def create(self, validated_data):
        validated_data['created_by'] = self.context['request'].user
        validated_data['prix_nuit_applique'] = validated_data['logement'].prix_nuit
        return super().create(validated_data)


class HistoriqueReservationSerializer(serializers.ModelSerializer):
    user_nom = serializers.CharField(source='user.full_name', read_only=True)
    action_display = serializers.CharField(source='get_action_display', read_only=True)

    class Meta:
        model = HistoriqueReservation
        fields = ['id', 'action', 'action_display', 'description', 'user_nom', 'created_at']
