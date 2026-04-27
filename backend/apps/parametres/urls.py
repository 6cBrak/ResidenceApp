from django.urls import path
from .views import ParametresView

urlpatterns = [
    path('', ParametresView.as_view()),
]
