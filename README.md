// filepath: c:\Users\hygin\OneDrive\Desktop\my website\my-website\README.md
# Venus Capital

A secure web application for financial management with user authentication, dashboard, and admin panel.

## Features

- User registration and login
- Dashboard for authenticated users
- Admin panel for user management
- Internationalization (English/French)
- Rate limiting and security middleware
- MongoDB integration

## Installation

1. Clone the repository
2. Install dependencies: `npm install`
3. Set up environment variables in `.env` file
4. Start the server: `npm start`

## Environment Variables

- `MONGO_URI`: MongoDB connection string
- `SESSION_SECRET`: Secret key for sessions
- `NODE_ENV`: Environment (development/production)
- `PORT`: Server port (default 3000)

## Usage

- Home: `http://localhost:3000`
- Login: `http://localhost:3000/auth/login`
- Signup: `http://localhost:3000/auth/signup`
- Dashboard: `http://localhost:3000/dashboard` (requires login)
- Admin: `http://localhost:3000/admin` (requires admin role)

## API Endpoints

- `/health`: Health check
- `/metrics`: System metrics
- `/test`: API test

## License

ISC