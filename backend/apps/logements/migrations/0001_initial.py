from django.conf import settings
from django.db import migrations, models
import django.core.validators
import django.db.models.deletion
from decimal import Decimal


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ('operations', '0001_initial'),
    ]

    operations = [
        migrations.CreateModel(
            name='TypeLogement',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('nom', models.CharField(max_length=100, unique=True, verbose_name='Nom')),
                ('description', models.TextField(blank=True, default='', verbose_name='Description')),
                ('is_active', models.BooleanField(default=True, verbose_name='Actif')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
            ],
            options={
                'verbose_name': 'Type de logement',
                'verbose_name_plural': 'Types de logement',
                'db_table': 'types_logement',
                'ordering': ['nom'],
            },
        ),
        migrations.CreateModel(
            name='OptionLogement',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('nom', models.CharField(max_length=100, unique=True, verbose_name='Option')),
                ('is_active', models.BooleanField(default=True, verbose_name='Actif')),
            ],
            options={
                'verbose_name': 'Option de logement',
                'verbose_name_plural': 'Options de logement',
                'db_table': 'options_logement',
                'ordering': ['nom'],
            },
        ),
        migrations.CreateModel(
            name='Logement',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('nom', models.CharField(max_length=100, verbose_name='Nom / Numéro')),
                ('prix_nuit', models.DecimalField(decimal_places=2, max_digits=12, validators=[django.core.validators.MinValueValidator(Decimal('0.01'))], verbose_name='Prix par nuit (FCFA)')),
                ('capacite', models.PositiveSmallIntegerField(default=1, verbose_name='Capacité (personnes)')),
                ('description', models.TextField(blank=True, default='', verbose_name='Description')),
                ('statut', models.CharField(choices=[('DISPONIBLE', 'Disponible'), ('OCCUPE', 'Occupé'), ('MAINTENANCE', 'En maintenance')], default='DISPONIBLE', max_length=20, verbose_name='Statut')),
                ('is_active', models.BooleanField(default=True, verbose_name='Actif')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('type_logement', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='logements', to='logements.typelogement', verbose_name='Type')),
                ('options', models.ManyToManyField(blank=True, related_name='logements', to='logements.optionlogement', verbose_name='Options')),
            ],
            options={
                'verbose_name': 'Logement',
                'verbose_name_plural': 'Logements',
                'db_table': 'logements',
                'ordering': ['nom'],
            },
        ),
        migrations.CreateModel(
            name='Client',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('civilite', models.CharField(blank=True, choices=[('M', 'M.'), ('Mme', 'Mme'), ('Mlle', 'Mlle')], default='', max_length=10, verbose_name='Civilité')),
                ('nom', models.CharField(max_length=100, verbose_name='Nom')),
                ('prenom', models.CharField(max_length=100, verbose_name='Prénom')),
                ('telephone', models.CharField(max_length=20, verbose_name='Téléphone')),
                ('email', models.EmailField(blank=True, default='', verbose_name='Email')),
                ('nationalite', models.CharField(blank=True, default='', max_length=100, verbose_name='Nationalité')),
                ('type_piece', models.CharField(blank=True, choices=[('CNI', 'CNI'), ('PASSEPORT', 'Passeport'), ('PERMIS', 'Permis de conduire'), ('AUTRE', 'Autre')], default='', max_length=20, verbose_name="Type de pièce d'identité")),
                ('numero_piece', models.CharField(blank=True, default='', max_length=100, verbose_name="Numéro de pièce d'identité")),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'verbose_name': 'Client',
                'verbose_name_plural': 'Clients',
                'db_table': 'clients_logement',
                'ordering': ['nom', 'prenom'],
            },
        ),
        migrations.CreateModel(
            name='Reservation',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('numero', models.CharField(max_length=20, unique=True, verbose_name='Numéro')),
                ('date_arrivee', models.DateField(verbose_name="Date d'arrivée")),
                ('date_depart', models.DateField(verbose_name='Date de départ')),
                ('prix_nuit_applique', models.DecimalField(decimal_places=2, max_digits=12, verbose_name='Prix/nuit appliqué (FCFA)')),
                ('statut', models.CharField(choices=[('EN_ATTENTE', 'En attente'), ('CONFIRMEE', 'Confirmée'), ('EN_COURS', 'En cours'), ('TERMINEE', 'Terminée'), ('ANNULEE', 'Annulée')], default='EN_ATTENTE', max_length=20, verbose_name='Statut')),
                ('notes', models.TextField(blank=True, default='', verbose_name='Notes')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('logement', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='reservations', to='logements.logement', verbose_name='Logement')),
                ('client', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='reservations', to='logements.client', verbose_name='Client')),
                ('created_by', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='reservations_creees', to=settings.AUTH_USER_MODEL, verbose_name='Créé par')),
            ],
            options={
                'verbose_name': 'Réservation',
                'verbose_name_plural': 'Réservations',
                'db_table': 'reservations',
                'ordering': ['-date_arrivee', '-created_at'],
            },
        ),
        migrations.CreateModel(
            name='Versement',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('type_versement', models.CharField(choices=[('ACOMPTE', 'Acompte'), ('SOLDE', 'Solde'), ('PAIEMENT', 'Paiement')], max_length=20, verbose_name='Type de versement')),
                ('numero_recu', models.CharField(max_length=20, unique=True, verbose_name='N° reçu')),
                ('date_versement', models.DateField(verbose_name='Date de versement')),
                ('montant', models.DecimalField(decimal_places=2, max_digits=12, validators=[django.core.validators.MinValueValidator(Decimal('0.01'))], verbose_name='Montant (FCFA)')),
                ('notes', models.TextField(blank=True, default='', verbose_name='Notes')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('reservation', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='versements', to='logements.reservation', verbose_name='Réservation')),
                ('operation', models.OneToOneField(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='versement_logement', to='operations.operation', verbose_name='Opération de caisse')),
                ('created_by', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='versements_logement', to=settings.AUTH_USER_MODEL, verbose_name='Enregistré par')),
            ],
            options={
                'verbose_name': 'Versement',
                'verbose_name_plural': 'Versements',
                'db_table': 'versements_logement',
                'ordering': ['-date_versement', '-created_at'],
            },
        ),
    ]
