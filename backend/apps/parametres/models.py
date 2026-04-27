from django.db import models


class Parametres(models.Model):
    """Singleton — toujours pk=1."""
    nom_entreprise = models.CharField(max_length=200, default='ResidenceApp', verbose_name='Nom de l\'entreprise')
    slogan = models.CharField(max_length=300, blank=True, default='', verbose_name='Slogan')
    adresse = models.TextField(blank=True, default='', verbose_name='Adresse')
    telephone = models.CharField(max_length=50, blank=True, default='', verbose_name='Téléphone')
    email = models.EmailField(blank=True, default='', verbose_name='Email')
    site_web = models.URLField(blank=True, default='', verbose_name='Site web')
    logo = models.ImageField(
        upload_to='parametres/', null=True, blank=True,
        verbose_name='Logo'
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'parametres'
        verbose_name = 'Paramètres'
        verbose_name_plural = 'Paramètres'

    def __str__(self):
        return self.nom_entreprise

    @classmethod
    def get(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)
