from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name='Parametres',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('nom_entreprise', models.CharField(default='ResidenceApp', max_length=200, verbose_name="Nom de l'entreprise")),
                ('slogan', models.CharField(blank=True, default='', max_length=300, verbose_name='Slogan')),
                ('adresse', models.TextField(blank=True, default='', verbose_name='Adresse')),
                ('telephone', models.CharField(blank=True, default='', max_length=50, verbose_name='Téléphone')),
                ('email', models.EmailField(blank=True, default='', verbose_name='Email')),
                ('site_web', models.URLField(blank=True, default='', verbose_name='Site web')),
                ('logo', models.ImageField(blank=True, null=True, upload_to='parametres/', verbose_name='Logo')),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'verbose_name': 'Paramètres',
                'verbose_name_plural': 'Paramètres',
                'db_table': 'parametres',
            },
        ),
    ]
