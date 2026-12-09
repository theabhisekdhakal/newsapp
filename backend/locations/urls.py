from django.urls import path

from .views import LocationTreeView

urlpatterns = [path('locations/tree/', LocationTreeView.as_view(), name='location-tree')]
