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

def robots_txt(request):
    """Serve robots.txt for search engines."""
    base_url = f"{request.scheme}://{request.get_host()}"
    content = "\n".join([
        "User-agent: *",
        "Allow: /",
        "Disallow: /admin/",
        "Disallow: /api/",
        "Disallow: /cron/",
        "Disallow: /test/",
        "Disallow: /login-fit/",
        "Disallow: /callback/",
        f"Sitemap: {base_url}/sitemap.xml",
        "",
    ])
    return HttpResponse(content, content_type="text/plain")

def sitemap_xml(request):
    """Serve XML sitemap for public indexable pages."""
    base_url = f"{request.scheme}://{request.get_host()}"
    public_paths = [
        ("/", "1.0", "weekly"),
        ("/login", "0.6", "monthly"),
        ("/register", "0.8", "monthly"),
        ("/privacy", "0.4", "yearly"),
        ("/terms", "0.4", "yearly"),
    ]
    urls = "\n".join(
        f"  <url>\n    <loc>{base_url}{p}</loc>\n    <changefreq>{freq}</changefreq>\n    <priority>{prio}</priority>\n  </url>"
        for p, prio, freq in public_paths
    )
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{urls}\n"
        "</urlset>\n"
    )
    return HttpResponse(xml, content_type="application/xml")

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', api.urls),
    path('robots.txt', robots_txt, name='robots_txt'),
    path('sitemap.xml', sitemap_xml, name='sitemap_xml'),
    path('', include('tracker.urls')),
    re_path(
        r'^(?!admin/|api/|static/|robots\.txt$|sitemap\.xml$|login-fit/|callback/|sync/|unsync/|test/|cron/).*$',
        spa_view,
        name='spa',
    ),
]
