# MANABI Role Permission Specification

| Feature | Student | Teacher | Admin | Official |
|---|---:|---:|---:|---:|
| View published class materials | Yes | Yes | Yes | Yes |
| View participants | Based on class access | Yes | Yes | Yes |
| Use class chat | Yes | Yes | Yes | Yes |
| View assignments | Yes | Yes | Yes | Yes |
| Submit assignments | Yes | Optional | Optional | Optional |
| Add materials | No | Yes | Yes | Yes |
| Edit/publish materials | No | Authorized scope | Yes | Yes |

Frontend visibility is not sufficient security. Every create/update/delete/publish endpoint must verify authenticated role and scope server-side. Use the existing MANABI authorization model; do not invent a parallel role system.
