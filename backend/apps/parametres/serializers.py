from rest_framework import serializers
from .models import Parametres


class ParametresSerializer(serializers.ModelSerializer):
    logo_url = serializers.SerializerMethodField()

    class Meta:
        model = Parametres
        fields = [
            'id', 'nom_entreprise', 'slogan', 'adresse',
            'telephone', 'email', 'site_web',
            'logo', 'logo_url', 'updated_at',
        ]
        read_only_fields = ['id', 'logo_url', 'updated_at']
        extra_kwargs = {'logo': {'required': False}}

    def get_logo_url(self, obj):
        if obj.logo:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.logo.url)
            return obj.logo.url
        return None
