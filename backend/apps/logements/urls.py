from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    TypeLogementViewSet, OptionLogementViewSet, LogementViewSet,
    ClientViewSet, ReservationViewSet, VersementViewSet,
)

router = DefaultRouter()
router.register(r'types-logement', TypeLogementViewSet)
router.register(r'options-logement', OptionLogementViewSet)
router.register(r'logements', LogementViewSet)
router.register(r'clients', ClientViewSet)
router.register(r'reservations', ReservationViewSet, basename='reservation')
router.register(r'versements', VersementViewSet, basename='versement')

urlpatterns = [
    path('', include(router.urls)),
]
