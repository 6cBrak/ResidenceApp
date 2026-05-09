from django.db import models
from django.conf import settings
from django.core.validators import MinValueValidator
from decimal import Decimal


class TypeVoiture(models.Model):
    nom = models.CharField(max_length=100, unique=True, verbose_name='Nom')
    is_active = models.BooleanField(default=True, verbose_name='Actif')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'types_voiture'
        verbose_name = 'Type de voiture'
        verbose_name_plural = 'Types de voiture'
        ordering = ['nom']

    def __str__(self):
        return self.nom


class Voiture(models.Model):
    STATUT_CHOICES = [
        ('DISPONIBLE', 'Disponible'),
        ('LOUE', 'Loué'),
        ('MAINTENANCE', 'En maintenance'),
    ]

    marque = models.CharField(max_length=100, verbose_name='Marque')
    modele = models.CharField(max_length=100, verbose_name='Modèle')
    immatriculation = models.CharField(max_length=20, unique=True, verbose_name='Immatriculation')
    type_voiture = models.ForeignKey(
        TypeVoiture, on_delete=models.PROTECT,
        related_name='voitures', verbose_name='Type'
    )
    annee = models.PositiveSmallIntegerField(null=True, blank=True, verbose_name='Année')
    couleur = models.CharField(max_length=50, blank=True, default='', verbose_name='Couleur')
    prix_bobo = models.DecimalField(
        max_digits=12, decimal_places=2, default=Decimal('0'),
        validators=[MinValueValidator(Decimal('0.01'))],
        verbose_name='Prix/jour à Bobo (FCFA)'
    )
    prix_hors_bobo = models.DecimalField(
        max_digits=12, decimal_places=2, default=Decimal('0'),
        validators=[MinValueValidator(Decimal('0.01'))],
        verbose_name='Prix/jour hors Bobo (FCFA)'
    )
    frais_chauffeur = models.DecimalField(
        max_digits=12, decimal_places=2, default=Decimal('0'),
        validators=[MinValueValidator(Decimal('0'))],
        verbose_name='Frais chauffeur/jour (FCFA)'
    )
    statut = models.CharField(
        max_length=20, choices=STATUT_CHOICES,
        default='DISPONIBLE', verbose_name='Statut'
    )
    is_active = models.BooleanField(default=True, verbose_name='Actif')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'voitures'
        verbose_name = 'Voiture'
        verbose_name_plural = 'Voitures'
        ordering = ['marque', 'modele']

    def __str__(self):
        return f'{self.marque} {self.modele} ({self.immatriculation})'


class Location(models.Model):
    STATUT_CHOICES = [
        ('EN_ATTENTE', 'En attente'),
        ('CONFIRMEE', 'Confirmée'),
        ('EN_COURS', 'En cours'),
        ('TERMINEE', 'Terminée'),
        ('ANNULEE', 'Annulée'),
    ]
    ZONE_CHOICES = [
        ('BOBO', 'À Bobo-Dioulasso'),
        ('HORS_BOBO', 'Hors Bobo-Dioulasso'),
    ]

    numero = models.CharField(max_length=20, unique=True, verbose_name='Numéro')
    voiture = models.ForeignKey(
        Voiture, on_delete=models.PROTECT,
        related_name='locations', verbose_name='Voiture'
    )
    client = models.ForeignKey(
        'logements.Client', on_delete=models.PROTECT,
        related_name='locations', verbose_name='Client'
    )
    date_depart = models.DateField(verbose_name='Date de départ')
    date_retour = models.DateField(verbose_name='Date de retour')
    prix_jour_applique = models.DecimalField(
        max_digits=12, decimal_places=2,
        verbose_name='Prix/jour zone appliqué (FCFA)'
    )
    frais_chauffeur_applique = models.DecimalField(
        max_digits=12, decimal_places=2, default=Decimal('0'),
        verbose_name='Frais chauffeur/jour appliqué (FCFA)'
    )
    remise_type = models.CharField(
        max_length=15,
        choices=[('MONTANT', 'Montant fixe (FCFA)'), ('POURCENTAGE', 'Pourcentage (%)')],
        blank=True, default='', verbose_name='Type de remise'
    )
    remise_valeur = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal('0'),
        validators=[MinValueValidator(Decimal('0'))],
        verbose_name='Valeur de la remise'
    )
    zone = models.CharField(
        max_length=20, choices=ZONE_CHOICES,
        default='BOBO', verbose_name='Zone'
    )
    avec_chauffeur = models.BooleanField(default=False, verbose_name='Avec chauffeur')
    statut = models.CharField(
        max_length=20, choices=STATUT_CHOICES,
        default='EN_ATTENTE', verbose_name='Statut'
    )
    notes = models.TextField(blank=True, default='', verbose_name='Notes')
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT,
        related_name='locations_creees', verbose_name='Créé par'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'locations_voiture'
        verbose_name = 'Location'
        verbose_name_plural = 'Locations'
        ordering = ['-date_depart', '-created_at']

    def __str__(self):
        return f'{self.numero} — {self.client} ({self.voiture})'

    @property
    def nombre_jours(self):
        return max((self.date_retour - self.date_depart).days, 0)

    @property
    def prix_jour_total(self):
        return self.prix_jour_applique + (self.frais_chauffeur_applique or Decimal('0'))

    @property
    def montant_brut(self):
        return self.prix_jour_total * self.nombre_jours

    @property
    def montant_remise(self):
        if not self.remise_type or not self.remise_valeur:
            return Decimal('0')
        if self.remise_type == 'POURCENTAGE':
            return (self.montant_brut * self.remise_valeur / 100).quantize(Decimal('1'))
        return min(self.remise_valeur, self.montant_brut)

    @property
    def montant_total(self):
        return self.montant_brut - self.montant_remise

    @property
    def total_verse(self):
        return sum(v.montant for v in self.versements.all())

    @property
    def reste_a_payer(self):
        return self.montant_total - self.total_verse

    def _generer_numero(self):
        from django.utils import timezone
        annee = timezone.now().year
        prefix = f'LOC-{annee}-'
        last = Location.objects.filter(numero__startswith=prefix).order_by('-numero').first()
        if last:
            try:
                seq = int(last.numero.split('-')[-1]) + 1
            except ValueError:
                seq = 1
        else:
            seq = 1
        return f'{prefix}{seq:04d}'

    def save(self, *args, **kwargs):
        if not self.numero:
            self.numero = self._generer_numero()
        if not self.prix_jour_applique:
            self.prix_jour_applique = (
                self.voiture.prix_bobo if self.zone == 'BOBO' else self.voiture.prix_hors_bobo
            )
        if not self.frais_chauffeur_applique and self.avec_chauffeur:
            self.frais_chauffeur_applique = self.voiture.frais_chauffeur
        super().save(*args, **kwargs)


class VersementLocation(models.Model):
    TYPE_CHOICES = [
        ('ACOMPTE', 'Acompte'),
        ('SOLDE', 'Solde'),
        ('PAIEMENT', 'Paiement'),
    ]

    location = models.ForeignKey(
        Location, on_delete=models.PROTECT,
        related_name='versements', verbose_name='Location'
    )
    type_versement = models.CharField(
        max_length=20, choices=TYPE_CHOICES,
        verbose_name='Type de versement'
    )
    numero_recu = models.CharField(max_length=25, unique=True, verbose_name='N° reçu')
    date_versement = models.DateField(verbose_name='Date de versement')
    montant = models.DecimalField(
        max_digits=12, decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
        verbose_name='Montant (FCFA)'
    )
    notes = models.TextField(blank=True, default='', verbose_name='Notes')
    operation = models.OneToOneField(
        'operations.Operation', on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='versement_location', verbose_name='Opération de caisse'
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT,
        related_name='versements_location', verbose_name='Enregistré par'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'versements_location'
        verbose_name = 'Versement location'
        verbose_name_plural = 'Versements location'
        ordering = ['-date_versement', '-created_at']

    def __str__(self):
        return f'{self.numero_recu} — {self.montant} FCFA ({self.location.numero})'

    def _generer_numero_recu(self):
        from django.utils import timezone
        annee = timezone.now().year
        prefix = f'REC-L-{annee}-'
        last = VersementLocation.objects.filter(
            numero_recu__startswith=prefix
        ).order_by('-numero_recu').first()
        if last:
            try:
                seq = int(last.numero_recu.split('-')[-1]) + 1
            except ValueError:
                seq = 1
        else:
            seq = 1
        return f'{prefix}{seq:04d}'

    def _creer_operation_caisse(self):
        from apps.operations.models import Operation
        tiers_nom = str(self.location.client)
        op = Operation.objects.create(
            date_operation=self.date_versement,
            nature='ENTREE',
            categorie='LOCATION',
            tiers_libre=f'{tiers_nom} — {self.location.numero}',
            montant=self.montant,
            commentaire=(
                f'Location : {self.location.voiture} | '
                f'{self.get_type_versement_display()} | '
                f'{self.location.numero}'
            ),
            created_by=self.created_by,
        )
        from apps.operations.views import get_or_create_solde_mois
        solde_mois = get_or_create_solde_mois(
            self.date_versement.month, self.date_versement.year
        )
        solde_mois.recalculer_totaux()
        solde_mois.save()
        return op

    def save(self, *args, **kwargs):
        is_new = self._state.adding
        if not self.numero_recu:
            self.numero_recu = self._generer_numero_recu()
        super().save(*args, **kwargs)
        if is_new and self.operation is None:
            op = self._creer_operation_caisse()
            VersementLocation.objects.filter(pk=self.pk).update(operation=op)
            self.operation = op


class HistoriqueLocation(models.Model):
    ACTION_CHOICES = [
        ('CREATION', 'Création'),
        ('STATUT', 'Changement de statut'),
        ('VERSEMENT', 'Versement'),
        ('MODIFICATION', 'Modification'),
    ]

    location = models.ForeignKey(
        Location, on_delete=models.CASCADE,
        related_name='historique', verbose_name='Location'
    )
    action = models.CharField(max_length=20, choices=ACTION_CHOICES, verbose_name='Action')
    description = models.CharField(max_length=255, verbose_name='Description')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT,
        related_name='historique_locations', verbose_name='Utilisateur'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'historique_locations'
        verbose_name = 'Historique location'
        verbose_name_plural = 'Historiques locations'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.location.numero} — {self.action}'
