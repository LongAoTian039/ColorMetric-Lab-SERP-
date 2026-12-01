FROM registry.cn-hangzhou.aliyuncs.com/dockerhub_mirror/nginx

ARG NDFX_API_UPSTREAM

RUN test -n "$NDFX_API_UPSTREAM" && printf '%s\n' \
    'server {' \
    '    listen 80;' \
    '    root /usr/share/nginx/html;' \
    '    location /api/ {' \
    "        proxy_pass ${NDFX_API_UPSTREAM};" \
    '        proxy_set_header Host $proxy_host;' \
    '        proxy_set_header X-Real-IP $remote_addr;' \
    '        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;' \
    '    }' \
    '    location / {' \
    '        try_files $uri $uri/ /index.html;' \
    '    }' \
    '}' > /etc/nginx/conf.d/default.conf

COPY dist/ /usr/share/nginx/html/
EXPOSE 80
EXPOSE 443
