from rest_framework.routers import DefaultRouter
from .views import TypeVoitureViewSet, VoitureViewSet, LocationViewSet, VersementLocationViewSet

router = DefaultRouter()
router.register('types-voiture', TypeVoitureViewSet, basename='types-voiture')
router.register('voitures', VoitureViewSet, basename='voitures')
router.register('locations', LocationViewSet, basename='locations')
router.register('versements-location', VersementLocationViewSet, basename='versements-location')

urlpatterns = router.urls
