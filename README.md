# 🚐 Vantrip - Alquiler de Campers (Backend)

## Proyecto Final Full Stack - Proyecto 13 - RTC

> 📡 **API Base URL:** [https://vantrip-api.vercel.app/api/v1/](https://vantrip-api.vercel.app/api/v1/)

> ⚠️ **Nota:** Este repositorio contiene únicamente el código del **Backend**. La interfaz está en el [Repositorio del Frontend](https://github.com/roliver97/P13_Vantrip_frontend), donde también se explica el sentido del proyecto.

API REST de Vantrip, una plataforma de alquiler de campers entre particulares, construida con Node.js, Express y MongoDB.

## 🚀 Tecnologías utilizadas

- **Node.js & Express** - Entorno de ejecución y framework para la API.
- **MongoDB & Mongoose** - Base de datos y modelado de relaciones.
- **JWT & Bcrypt** - Autenticación y cifrado de contraseñas.
- **Cloudinary & Multer** - Subida y gestión de imágenes.
- **Nominatim (OpenStreetMap)** - Coordenadas y provincia a partir de la población.
- **Dotenv** - Variables de entorno.

## 📂 Estructura del Proyecto

```text
📦 P13_Vantrip_backend
┣ 📂 data              # CSV de usuarios, campers y reservas
┣ 📂 docs              # Documentación de las imágenes de la seed
┣ 📂 src
┃ ┣ 📂 api
┃ ┃ ┣ 📂 controllers   # Lógica de negocio
┃ ┃ ┣ 📂 models        # User, Camper, Booking
┃ ┃ ┗ 📂 routes        # Endpoints
┃ ┣ 📂 config          # DB, Cloudinary y JWT
┃ ┣ 📂 middlewares     # Autenticación, subida de archivos y errores
┃ ┣ 📂 seeds           # Carga de datos desde los CSV
┃ ┗ 📂 utils           # Funciones auxiliares
┣ 📜 .env.example
┣ 📜 index.js
┗ 📜 package.json
```

## 🛠️ Instalación y Configuración

1.  **Clonar el repositorio:**

    ```bash
    git clone https://github.com/roliver97/P13_Vantrip_backend.git
    cd P13_Vantrip_backend
    ```

2.  **Instalar dependencias:**

    ```bash
    npm install
    ```

3.  **Configurar variables de entorno:**
    Crea un archivo `.env` basándote en `.env.example`:

    ```env
    PORT=3000
    DB_URL=mongodb+srv://usuario:password@cluster.mongodb.net/...
    JWT_SECRET=tu_clave_secreta_jwt
    CLOUD_NAME=tu_cloud_name
    API_KEY=tu_api_key
    API_SECRET=tu_api_secret
    ```

4.  **Cargar la seed** (⚠️ borra antes los usuarios, campers y reservas):

    ```bash
    npm run seed
    ```

5.  **Arrancar el servidor:**

    ```bash
    npm run dev
    ```

## 🌱 Datos iniciales

La seed lee los CSV con `fs` e inserta 30 usuarios, 40 campers y 30 reservas, relacionados mediante el email del usuario y el código de cada camper.

## 🔐 Autenticación y Seguridad (Middlewares)

- **isAuth / optionalAuth:** verifican el JWT (obligatorio u opcional).
- **isAdmin:** restringe rutas a administradores.
- **isSelfOrAdmin, isCamperOwnerOrAdmin, isBookingOwnerOrAdmin:** cada usuario solo modifica lo suyo, salvo que sea administrador.

## 📡 Endpoints de la API

Todas las rutas empiezan por `/api/v1`.

### 👤 Usuarios

| Método   | Endpoint                     | Descripción              | Acceso         |
| :------- | :--------------------------- | :----------------------- | :------------- |
| `POST`   | `/users/register`            | Registro con avatar      | Público        |
| `POST`   | `/users/login`               | Inicio de sesión         | Público        |
| `GET`    | `/users`                     | Lista de usuarios        | Admin          |
| `GET`    | `/users/me`                  | Usuario de la sesión     | Autenticado    |
| `GET`    | `/users/:id`                 | Perfil de un usuario     | Público        |
| `PATCH`  | `/users/password`            | Cambiar contraseña       | Autenticado    |
| `PATCH`  | `/users/favorites/:camperId` | Añadir o quitar favorito | Autenticado    |
| `PUT`    | `/users/:id`                 | Actualizar perfil        | Propio o admin |
| `DELETE` | `/users/:id`                 | Eliminar usuario         | Propio o admin |
| `PATCH`  | `/users/:id/role`            | Cambiar rol              | Admin          |

### 🚐 Campers

| Método   | Endpoint              | Descripción                 | Acceso              |
| :------- | :-------------------- | :-------------------------- | :------------------ |
| `GET`    | `/campers`            | Lista con filtros           | Público             |
| `GET`    | `/campers/:id`        | Detalle                     | Público (aprobadas) |
| `POST`   | `/campers`            | Publicar (hasta 8 imágenes) | Autenticado         |
| `PUT`    | `/campers/:id`        | Editar                      | Propietario o admin |
| `PATCH`  | `/campers/:id/status` | Cambiar estado              | Propietario o admin |
| `DELETE` | `/campers/:id`        | Eliminar                    | Propietario o admin |
| `DELETE` | `/campers/:id/images` | Eliminar una imagen         | Propietario o admin |

### 📅 Reservas

| Método  | Endpoint                                  | Descripción        | Acceso          |
| :------ | :---------------------------------------- | :----------------- | :-------------- |
| `POST`  | `/bookings`                               | Crear reserva      | Autenticado     |
| `GET`   | `/bookings`                               | Todas las reservas | Admin           |
| `GET`   | `/bookings/me`                            | Mis reservas       | Autenticado     |
| `GET`   | `/bookings/camper/:camperId/availability` | Fechas ocupadas    | Público         |
| `GET`   | `/bookings/:id`                           | Detalle            | Titular o admin |
| `PATCH` | `/bookings/:id`                           | Cancelar           | Titular o admin |
| `PATCH` | `/bookings/:id/status`                    | Moderar            | Admin           |

## 💾 Modelos de Datos

- **User:** `firstName`, `lastName`, `username`, `email`, `password` (cifrada), `role` (`user` o `admin`), `avatar`, `favorites` y `postedCampers` (referencias a Camper).
- **Camper:** datos del vehículo, `owner` (referencia a User), precios y temporadas, `images`, ubicación y coordenadas, `status` (`pending`, `approved`, `rejected`, `workshop`, `discontinued`).
- **Booking:** `user` y `camper` (referencias), datos de contacto, fechas, `totalPrice`, `status` (`pending`, `confirmed`, `cancelled`, `rejected`) y `rejectionReason`.

---

Autor: Roman Oliver Gil
