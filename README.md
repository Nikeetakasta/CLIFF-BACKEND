# CLIFF Backend API

Node.js Express backend API with user authentication using JWT tokens and MongoDB.

## Features

- User Registration with email validation
- User Login with JWT authentication
- Password hashing with bcryptjs
- Protected routes middleware
- CORS enabled for frontend integration
- MongoDB integration with Mongoose
- Environment configuration

## Installation

1. **Navigate to the backend directory:**
```bash
cd d:\CLIFF\CLIFF-Backend
```

2. **Install dependencies:**
```bash
npm install
```

3. **Set up environment variables:**
   - `.env` file is already created with default values
   - Change `JWT_SECRET` to a secure key in production

## Running the Server

### Development (with auto-reload):
```bash
npm run dev
```

### Production:
```bash
npm start
```

The server will run on `http://localhost:5000`

## API Endpoints

### Authentication

#### Register User
- **POST** `/api/auth/register`
- **Body:**
  ```json
  {
    "fullName": "John Doe",
    "email": "john@example.com",
    "password": "password123",
    "confirmPassword": "password123"
  }
  ```
- **Response:**
  ```json
  {
    "success": true,
    "message": "User registered successfully",
    "token": "jwt_token_here",
    "user": {
      "id": "user_id",
      "fullName": "John Doe",
      "email": "john@example.com"
    }
  }
  ```

#### Login User
- **POST** `/api/auth/login`
- **Body:**
  ```json
  {
    "email": "john@example.com",
    "password": "password123"
  }
  ```
- **Response:**
  ```json
  {
    "success": true,
    "message": "Login successful",
    "token": "jwt_token_here",
    "user": {
      "id": "user_id",
      "fullName": "John Doe",
      "email": "john@example.com"
    }
  }
  ```

#### Get Current User (Protected)
- **GET** `/api/auth/me`
- **Headers:**
  ```
  Authorization: Bearer <jwt_token>
  ```
- **Response:**
  ```json
  {
    "success": true,
    "data": {
      "_id": "user_id",
      "fullName": "John Doe",
      "email": "john@example.com",
      "createdAt": "2026-04-19T...",
      "updatedAt": "2026-04-19T..."
    }
  }
  ```

#### Health Check
- **GET** `/api/health`
- **Response:**
  ```json
  {
    "success": true,
    "message": "Server is running"
  }
  ```

## Frontend Integration

### Using Fetch API

```javascript
// Register
const registerUser = async (userData) => {
  const response = await fetch('http://localhost:5000/api/auth/register', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(userData),
  });
  const data = await response.json();
  localStorage.setItem('token', data.token);
  return data;
};

// Login
const loginUser = async (credentials) => {
  const response = await fetch('http://localhost:5000/api/auth/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(credentials),
  });
  const data = await response.json();
  localStorage.setItem('token', data.token);
  return data;
};

// Get current user
const getCurrentUser = async () => {
  const token = localStorage.getItem('token');
  const response = await fetch('http://localhost:5000/api/auth/me', {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });
  return response.json();
};
```

### Using Axios (if installed)

```javascript
import axios from 'axios';

const API_URL = 'http://localhost:5000/api/auth';

// Create axios instance with default headers
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Register
export const registerUser = (userData) => api.post('/register', userData);

// Login
export const loginUser = (credentials) => api.post('/login', credentials);

// Get current user
export const getCurrentUser = () => api.get('/me');
```

## Database Setup

### MongoDB Local Setup (Windows)

1. Download and install MongoDB from https://www.mongodb.com/try/download/community
2. After installation, MongoDB service should start automatically
3. Default URI is `mongodb://localhost:27017/cliff`

### MongoDB Atlas (Cloud)

For production, use MongoDB Atlas:
1. Create account at https://www.mongodb.com/cloud/atlas
2. Create a new cluster
3. Update `MONGODB_URI` in `.env`:
   ```
   MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/cliff?retryWrites=true&w=majority
   ```

## Project Structure

```
CLIFF-Backend/
├── config/
│   └── database.js        # MongoDB connection
├── controllers/
│   └── authController.js  # Authentication logic
├── middleware/
│   └── auth.js            # JWT verification middleware
├── models/
│   └── User.js            # User schema and methods
├── routes/
│   └── auth.js            # Authentication routes
├── .env                   # Environment variables
├── .env.example           # Example environment variables
├── .gitignore             # Git ignore rules
├── package.json           # Dependencies
├── README.md              # This file
└── server.js              # Main server file
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| PORT | Server port | 5000 |
| MONGODB_URI | MongoDB connection string | mongodb://localhost:27017/cliff |
| JWT_SECRET | JWT signing secret | cliff_super_secret_key_2026 |
| JWT_EXPIRE | JWT expiration time | 7d |
| NODE_ENV | Environment type | development |
| FRONTEND_URL | Frontend URL for CORS | http://localhost:3000 |

## Troubleshooting

### MongoDB Connection Error
- Ensure MongoDB is installed and running
- Check MONGODB_URI in .env
- On Windows, start MongoDB service: `net start MongoDB`

### Port Already in Use
- Change PORT in .env or kill process on that port

### CORS Issues
- Ensure FRONTEND_URL in .env matches your frontend URL
- Check browser console for detailed error messages

## Next Steps

1. Install dependencies: `npm install`
2. Make sure MongoDB is running
3. Start the server: `npm run dev`
4. Test endpoints using Postman or curl
5. Integrate with your CLIFF-Web frontend

## License

ISC
