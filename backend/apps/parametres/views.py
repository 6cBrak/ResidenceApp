from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser

from .models import Parametres
from .serializers import ParametresSerializer
from apps.authentication.permissions import IsAdmin


class ParametresView(APIView):
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        if self.request.method == 'GET':
            return [IsAuthenticated()]
        return [IsAdmin()]

    def get(self, request):
        params = Parametres.get()
        return Response(ParametresSerializer(params, context={'request': request}).data)

    def patch(self, request):
        params = Parametres.get()
        # Supprime l'ancien logo si un nouveau est envoyé
        if 'logo' in request.FILES and params.logo:
            params.logo.delete(save=False)
        serializer = ParametresSerializer(params, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
