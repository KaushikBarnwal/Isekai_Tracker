from pathlib import Path
from django.conf import settings
from django.contrib import admin
from django.http import HttpResponse
from django.urls import include, path, re_path
from .api import api

def spa_view(request):
    """Serve the built React SPA entrypoint."""
    index_path = Path(settings.BASE_DIR) / 'frontend' / 'dist' / 'index.html'
    if not index_path.exists():
        return HttpResponse(
            'Frontend build not found. Run "cd frontend && npm run build".',
            status=503,
        )
    return HttpResponse(index_path.read_text(encoding='utf-8'), content_type='text/html')

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', api.urls),
    path('', include('tracker.urls')),
    re_path(
        r'^(?!admin/|api/|static/|login-fit/|callback/|sync/|unsync/|test/|cron/).*$',
        spa_view,
        name='spa',
    ),
]
