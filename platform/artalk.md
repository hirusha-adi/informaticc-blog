# Artalk service notes

Comments were disabled before the migration. The static blog has no Artalk client.
These notes keep the existing server configuration and dashboard reference for the service operator.

- Server URL is `https://comments.informati.cc/`.
- The site name is `Informaticc Blog`.
- The allowed origins are `http://informati.cc` and `https://informati.cc`.
- Each discussion used the article pathname as its page key.

![Artalk dashboard](../.github/image.png)

## Backend Setup

The service uses this `docker-compose.yml` file.

```yml
services:
  artalk:
    container_name: hirusha-informaticc-artalk
    image: artalk/artalk-go
    restart: unless-stopped
#    ports:
#      - 8080:23366
    volumes:
      - ./data:/data
    environment:
      - TZ=Australia/Melbourne
      - ATK_LOCALE=en
      - ATK_SITE_DEFAULT=informaticc
      - ATK_SITE_URL=https://comments.informati.cc
    networks:
      - intranet_1

networks:
  intranet_1:
    external: true
```

And the `Caddyfile` should look something like this assuming caddy also has access to that same (shared) network (`intranet_1` in this case).

```caddyfile
comments.informati.cc {
    reverse_proxy hirusha-informaticc-artalk:23366
}
```

After `docker compose up -d`, make sure to run the command below to create a new user:

```
docker exec -it hirusha-informaticc-artalk artalk admin
```
