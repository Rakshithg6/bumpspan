from django.conf.urls import url
from django.utils.translation import ugettext_lazy as _
from django.utils.encoding import force_text
from django.utils import timezone


urlpatterns = [
    url(r"^users/$", user_list),
]


def stamp():
    return force_text(timezone.utc)
