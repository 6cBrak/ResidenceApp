from django.db import models
from django.conf import settings
from django.core.validators import MinValueValidator
from decimal import Decimal


class TypeLogement(models.Model):
    nom = models.CharField(max_length=100, unique=True, verbose_name='Nom')
    description = models.TextField(blank=True, default='', verbose_name='Description')
    is_active = models.BooleanField(default=True, verbose_name='Actif')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'types_logement'
        verbose_name = 'Type de logement'
        verbose_name_plural = 'Types de logement'
        ordering = ['nom']

    def __str__(self):
        return self.nom


class OptionLogement(models.Model):
    nom = models.CharField(max_length=100, unique=True, verbose_name='Option')
    is_active = models.BooleanField(default=True, verbose_name='Actif')

    class Meta:
        db_table = 'options_logement'
        verbose_name = 'Option de logement'
        verbose_name_plural = 'Options de logement'
        ordering = ['nom']

    def __str__(self):
        return self.nom


class Logement(models.Model):
    STATUT_CHOICES = [
        ('DISPONIBLE', 'Disponible'),
        ('OCCUPE', 'Occupé'),
        ('MAINTENANCE', 'En maintenance'),
    ]

    nom = models.CharField(max_length=100, verbose_name='Nom / Numéro')
    type_logement = models.ForeignKey(
        TypeLogement,
        on_delete=models.PROTECT,
        related_name='logements',
        verbose_name='Type'
    )
    options = models.ManyToManyField(
        OptionLogement,
        blank=True,
        related_name='logements',
        verbose_name='Options'
    )
    prix_nuit = models.DecimalField(
        max_digits=12, decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
        verbose_name='Prix par nuit (FCFA)'
    )
    capacite = models.PositiveSmallIntegerField(default=1, verbose_name='Capacité (personnes)')
    description = models.TextField(blank=True, default='', verbose_name='Description')
    statut = models.CharField(
        max_length=20, choices=STATUT_CHOICES,
        default='DISPONIBLE', verbose_name='Statut'
    )
    is_active = models.BooleanField(default=True, verbose_name='Actif')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'logements'
        verbose_name = 'Logement'
        verbose_name_plural = 'Logements'
        ordering = ['nom']

    def __str__(self):
        return f'{self.nom} ({self.type_logement.nom})'


class Client(models.Model):
    CIVILITE_CHOICES = [
        ('M', 'M.'),
        ('Mme', 'Mme'),
        ('Mlle', 'Mlle'),
    ]
    TYPE_PIECE_CHOICES = [
        ('CNI', 'CNI'),
        ('PASSEPORT', 'Passeport'),
        ('PERMIS', 'Permis de conduire'),
        ('AUTRE', 'Autre'),
    ]

    civilite = models.CharField(
        max_length=10, choices=CIVILITE_CHOICES,
        blank=True, default='', verbose_name='Civilité'
    )
    nom = models.CharField(max_length=100, verbose_name='Nom')
    prenom = models.CharField(max_length=100, verbose_name='Prénom')
    telephone = models.CharField(max_length=20, verbose_name='Téléphone')
    email = models.EmailField(blank=True, default='', verbose_name='Email')
    nationalite = models.CharField(max_length=100, blank=True, default='', verbose_name='Nationalité')
    type_piece = models.CharField(
        max_length=20, choices=TYPE_PIECE_CHOICES,
        blank=True, default='', verbose_name="Type de pièce d'identité"
    )
    numero_piece = models.CharField(
        max_length=100, blank=True, default='',
        verbose_name="Numéro de pièce d'identité"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'clients_logement'
        verbose_name = 'Client'
        verbose_name_plural = 'Clients'
        ordering = ['nom', 'prenom']

    def __str__(self):
        return f'{self.civilite} {self.nom} {self.prenom}'.strip()

    @property
    def nom_complet(self):
        parts = [self.civilite, self.nom, self.prenom]
        return ' '.join(p for p in parts if p)


class Reservation(models.Model):
    STATUT_CHOICES = [
        ('EN_ATTENTE', 'En attente'),
        ('CONFIRMEE', 'Confirmée'),
        ('EN_COURS', 'En cours'),
        ('TERMINEE', 'Terminée'),
        ('ANNULEE', 'Annulée'),
    ]

    numero = models.CharField(max_length=20, unique=True, verbose_name='Numéro')
    logement = models.ForeignKey(
        Logement,
        on_delete=models.PROTECT,
        related_name='reservations',
        verbose_name='Logement'
    )
    client = models.ForeignKey(
        Client,
        on_delete=models.PROTECT,
        related_name='reservations',
        verbose_name='Client'
    )
    date_arrivee = models.DateField(verbose_name="Date d'arrivée")
    date_depart = models.DateField(verbose_name='Date de départ')
    prix_nuit_applique = models.DecimalField(
        max_digits=12, decimal_places=2,
        verbose_name='Prix/nuit appliqué (FCFA)'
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
    statut = models.CharField(
        max_length=20, choices=STATUT_CHOICES,
        default='EN_ATTENTE', verbose_name='Statut'
    )
    notes = models.TextField(blank=True, default='', verbose_name='Notes')
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='reservations_creees',
        verbose_name='Créé par'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'reservations'
        verbose_name = 'Réservation'
        verbose_name_plural = 'Réservations'
        ordering = ['-date_arrivee', '-created_at']

    def __str__(self):
        return f'{self.numero} — {self.client} ({self.logement})'

    @property
    def nombre_nuits(self):
        return max((self.date_depart - self.date_arrivee).days, 0)

    @property
    def montant_brut(self):
        return self.prix_nuit_applique * self.nombre_nuits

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
        prefix = f'RES-{annee}-'
        last = (
            Reservation.objects
            .filter(numero__startswith=prefix)
            .order_by('-numero')
            .first()
        )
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
        if not self.prix_nuit_applique:
            self.prix_nuit_applique = self.logement.prix_nuit
        super().save(*args, **kwargs)


class Versement(models.Model):
    TYPE_CHOICES = [
        ('ACOMPTE', 'Acompte'),
        ('SOLDE', 'Solde'),
        ('PAIEMENT', 'Paiement'),
    ]

    reservation = models.ForeignKey(
        Reservation,
        on_delete=models.PROTECT,
        related_name='versements',
        verbose_name='Réservation'
    )
    type_versement = models.CharField(
        max_length=20, choices=TYPE_CHOICES,
        verbose_name='Type de versement'
    )
    numero_recu = models.CharField(max_length=20, unique=True, verbose_name='N° reçu')
    date_versement = models.DateField(verbose_name='Date de versement')
    montant = models.DecimalField(
        max_digits=12, decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
        verbose_name='Montant (FCFA)'
    )
    notes = models.TextField(blank=True, default='', verbose_name='Notes')
    operation = models.OneToOneField(
        'operations.Operation',
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='versement_logement',
        verbose_name='Opération de caisse'
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='versements_logement',
        verbose_name='Enregistré par'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'versements_logement'
        verbose_name = 'Versement'
        verbose_name_plural = 'Versements'
        ordering = ['-date_versement', '-created_at']

    def __str__(self):
        return f'{self.numero_recu} — {self.montant} FCFA ({self.reservation.numero})'

    def _generer_numero_recu(self):
        from django.utils import timezone
        annee = timezone.now().year
        prefix = f'REC-{annee}-'
        last = (
            Versement.objects
            .filter(numero_recu__startswith=prefix)
            .order_by('-numero_recu')
            .first()
        )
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
        tiers_nom = str(self.reservation.client)
        op = Operation.objects.create(
            date_operation=self.date_versement,
            nature='ENTREE',
            categorie='LOGEMENT',
            tiers_libre=f'{tiers_nom} — {self.reservation.numero}',
            montant=self.montant,
            commentaire=(
                f'Logement : {self.reservation.logement} | '
                f'{self.get_type_versement_display()} | '
                f'Réservation {self.reservation.numero}'
            ),
            created_by=self.created_by,
        )
        # Recalcule le solde du mois concerné
        from apps.operations.views import get_or_create_solde_mois
        solde_mois = get_or_create_solde_mois(
            self.date_versement.month,
            self.date_versement.year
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
            Versement.objects.filter(pk=self.pk).update(operation=op)
            self.operation = op


class HistoriqueReservation(models.Model):
    ACTION_CHOICES = [
        ('CREATION', 'Création'),
        ('STATUT', 'Changement de statut'),
        ('VERSEMENT', 'Versement'),
        ('MODIFICATION', 'Modification'),
    ]

    reservation = models.ForeignKey(
        Reservation,
        on_delete=models.CASCADE,
        related_name='historique',
        verbose_name='Réservation'
    )
    action = models.CharField(max_length=20, choices=ACTION_CHOICES, verbose_name='Action')
    description = models.CharField(max_length=255, verbose_name='Description')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='historique_reservations',
        verbose_name='Utilisateur'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'historique_reservations'
        verbose_name = 'Historique réservation'
        verbose_name_plural = 'Historiques réservations'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.reservation.numero} — {self.action}'
