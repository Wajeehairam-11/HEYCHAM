# HEYCHAM – Social Messaging Platform

HEYCHAM is a full-stack social messaging platform built with React, Node.js, Express, and MongoDB. It provides a connected digital space where users can communicate, share stories, discover content, interact with friends, and enjoy interactive experiences through a modern and user-friendly interface.

The platform combines real-time messaging, social networking, privacy controls, personalization, and interactive features into one application.

## Features

- **User Authentication:** Register and log in to access personalized application features.
- **Real-Time Messaging:** Communicate with friends through real-time private conversations.
- **Chat Management:** Manage individual conversations and customize chat experiences.
- **Secret Chats:** Hide and protect selected conversations using a personal secret PIN.
- **Saved Messages:** Save important messages for later access.
- **Chat Customization:** Set individual wallpapers for conversations.
- **User Profiles:** Access personal profiles and explore other users' public profiles.
- **Stories:** Share stories with audience and visibility controls.
- **Close Friends:** Manage Close Friends and share content with selected people.
- **Follow System:** Send, receive, accept, and manage follow requests.
- **Private Accounts:** Manage account privacy and follower visibility.
- **Streaks:** Maintain interactive streaks with friends.
- **Vibe:** Explore a short-form entertainment experience.
- **Beyond:** Discover and explore content and people.
- **Mind Games:** Enjoy interactive games and challenges.
- **Push Notifications:** Receive message, call, and social notifications.
- **Notification Sounds:** Separate notification sounds for messages, calls, and social activities.
- **Appearance Settings:** Switch between Light and Dark themes with personalized appearance preferences.
- **Progressive Web App (PWA):** Install HEYCHAM on supported Android and iOS devices for an app-like experience.
- **Responsive Design:** Access the platform across desktop and mobile devices.
- **Guest Demo Mode:** Explore supported application features using sample demonstration data.

## Live Application

- **Frontend:** https://heycham.vercel.app/
- **Backend API:** https://heycham.onrender.com/api
- **GitHub Repository:** https://github.com/Wajeehairam-11/HEYCHAM

## Technologies Used

- React.js
- Vite
- JavaScript
- HTML5
- CSS3
- Lucide React
- Framer Motion
- Recharts
- Axios
- Node.js
- Express.js
- MongoDB
- Mongoose
- Socket.IO
- REST API
- JSON Web Token (JWT)
- Web Push Notifications
- Git & GitHub
- MongoDB Atlas
- Vercel
- Render

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/Wajeehairam-11/HEYCHAM.git
```

### 2. Open the Project Folder

```bash
cd HEYCHAM
```

### 3. Install Backend Dependencies

```bash
cd backend
npm install
```

### 4. Configure Backend Environment Variables

Create a `.env` file inside the backend folder and configure the required environment variables.

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
VAPID_PUBLIC_KEY=your_vapid_public_key
VAPID_PRIVATE_KEY=your_vapid_private_key
```

Configure other environment variables required by your backend configuration, including email and notification settings.

Never expose private keys or credentials in the GitHub repository.

### 5. Start the Backend Server

```bash
npm run dev
```

### 6. Install Frontend Dependencies

Open another terminal:

```bash
cd HEYCHAM/frontend
npm install
```

### 7. Configure Frontend Environment Variables

Create a `.env` file inside the frontend folder.

```env
VITE_API_URL=http://localhost:5000/api
VITE_VAPID_PUBLIC_KEY=your_vapid_public_key
```

### 8. Start the Frontend

```bash
npm run dev
```

Open the local URL displayed in your terminal to access HEYCHAM.

## Database

HEYCHAM uses MongoDB Atlas for storing application data, including user accounts, conversations, messages, profiles, stories, follow requests, notifications, game information, and other application-related information.

Mongoose is used for database connectivity, schema definition, and data management.

## Deployment

- **Frontend:** Deployed on Vercel.
- **Backend:** Deployed on Render.
- **Database:** Hosted on MongoDB Atlas.
- **Version Control:** Managed using Git and GitHub.

## Project Purpose

HEYCHAM was developed as a full-stack social messaging application to bring communication, social networking, privacy, and interactive experiences together in one platform.

The project demonstrates practical knowledge of React.js, Node.js, Express.js, MongoDB, real-time communication, REST API development, authentication, Progressive Web Applications, and full-stack application deployment.

## Author

**Shaik Wajeeha Iram**

B.Tech Computer Science and Engineering | 2025

GitHub: [Wajeehairam-11](https://github.com/Wajeehairam-11)

---

**HEYCHAM – Chat. Connect. Repeat.**