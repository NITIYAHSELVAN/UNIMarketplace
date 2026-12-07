# 🛍️ UNIMarketplace

> A full-stack university marketplace platform where students can buy, sell, and trade — built for the CAT304 Group 3 project.

---

## 📌 Table of Contents

- [About the Project](#about-the-project)
- [Tech Stack](#tech-stack)
- [Features](#features)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Environment Variables](#environment-variables)
  - [Running the App](#running-the-app)
- [API Endpoints](#api-endpoints)
- [Pages & Routes](#pages--routes)
- [Team](#team)

---

## 📖 About the Project

**UNIMarketplace** is a university-focused e-commerce platform that allows students to create shops, list products and events, communicate with buyers/sellers via real-time chat, and complete secure payments — all within a single platform.

Built as part of the **CAT304 Software Project Management** course at **Universiti Sains Malaysia (USM)**.

---

## 🧰 Tech Stack

### Frontend
| Technology | Purpose |
|---|---|
| React 18 | UI framework |
| Redux + Redux Toolkit | State management |
| React Router v6 | Client-side routing |
| Axios | HTTP requests |
| Socket.IO Client | Real-time messaging |
| TailwindCSS | Styling |
| React Toastify | Notifications |
| React Icons | Icon library |

### Backend
| Technology | Purpose |
|---|---|
| Node.js + Express | REST API server |
| MongoDB + Mongoose | Database |
| JWT | Authentication |
| Bcrypt | Password hashing |
| Cloudinary | Image storage |
| Nodemailer | Email service |
| Cookie-Parser | Cookie handling |

### Socket Server
| Technology | Purpose |
|---|---|
| Socket.IO | Real-time bidirectional communication |
| Express | HTTP server base |

---

## ✨ Features

### 👤 User
- Register & login with email verification (activation link)
- View & update profile, manage addresses
- Browse products by category, search, and filter
- Add items to cart and wishlist
- Pay each seller by scanning their QR code (DuitNow / e-wallet / bank) and upload the receipt
- Re-upload a receipt from the order page if the seller rejects it
- Track orders in real-time
- Real-time inbox / messaging with sellers

### 🏪 Seller / Shop
- Create and manage a shop
- List products with images (via Cloudinary)
- Create time-limited events / flash sales with countdown
- Generate coupon codes
- Upload a payment QR code (Dashboard → Payment QR)
- Check each buyer's receipt and confirm or reject the payment before shipping
- Manage all orders and handle refunds
- Withdraw earnings
- Real-time messaging with buyers

### 🌐 General
- Best Selling products page
- Events & promotions page
- FAQ page
- Responsive design

---

## 📂 Project Structure

```
UNIMarketplace/
├── backend/                  # Express REST API
│   ├── config/
│   │   └── .env              # Environment variables (NOT committed)
│   ├── controller/           # Route handlers
│   │   ├── user.js
│   │   ├── shop.js
│   │   ├── product.js
│   │   ├── event.js
│   │   ├── order.js
│   │   ├── payment.js
│   │   ├── coupounCode.js
│   │   ├── conversation.js
│   │   ├── message.js
│   │   └── withdraw.js
│   ├── db/
│   │   └── Database.js       # MongoDB connection
│   ├── middleware/
│   │   ├── auth.js           # JWT auth middleware
│   │   └── error.js          # Global error handler
│   ├── model/                # Mongoose schemas
│   │   ├── user.js
│   │   ├── shop.js
│   │   ├── product.js
│   │   ├── event.js
│   │   ├── order.js
│   │   ├── conversationModel.js
│   │   ├── messages.js
│   │   ├── couponCode.js
│   │   └── withdraw.js
│   ├── utils/
│   │   ├── ErrorHandler.js
│   │   ├── jwtToken.js
│   │   ├── sendMail.js
│   │   └── shopToken.js
│   ├── app.js
│   └── server.js
│
├── frontend/                 # React application
│   ├── public/
│   └── src/
│       ├── components/       # Reusable UI components
│       │   ├── cart/
│       │   ├── Checkout/
│       │   ├── Events/
│       │   ├── Layout/
│       │   ├── Login/
│       │   ├── Payment/
│       │   ├── Products/
│       │   ├── Profile/
│       │   ├── Route/        # Landing page sections
│       │   ├── Shop/
│       │   ├── Signup/
│       │   └── Wishlist/
│       ├── pages/            # Page-level components
│       ├── redux/
│       │   ├── actions/
│       │   ├── reducers/
│       │   └── store.js
│       ├── routes/           # Protected route wrappers
│       ├── static/           # Static data (categories, etc.)
│       ├── styles/
│       └── server.js         # API base URL config
│
└── socket/                   # Socket.IO server
    ├── index.js
    └── .env
```

---

## 🚀 Getting Started

### Prerequisites

Make sure you have the following installed:

- [Node.js](https://nodejs.org/) v18+
- [npm](https://www.npmjs.com/) v8+
- A [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) account (or local MongoDB)
- A [Cloudinary](https://cloudinary.com/) account (stores product images, QR codes and receipts)

---

### Installation

Clone the repository:

```bash
git clone https://github.com/NITIYAHSELVAN/UNIMarketplace.git
cd UNIMarketplace
```

Install dependencies for all three services:

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install

# Socket server
cd ../socket
npm install
```

---

### Environment Variables

#### Backend — `backend/config/.env`

Create the file `backend/config/.env` with the following:

```env
PORT=8000
DB_URL=mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/<dbname>

JWT_SECRET_KEY=your_jwt_secret
JWT_EXPIRES=7d
ACTIVATION_SECRET=your_activation_secret

SMPT_SERVICE=gmail
SMPT_HOST=smtp.gmail.com
SMPT_PORT=465
SMPT_MAIL=your_email@gmail.com
SMPT_PASSWORD=your_gmail_app_password

CLOUDINARY_NAME=your_cloudinary_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

# Deployment (optional locally)
# Address of the website, used for CORS and activation-email links
CLIENT_URL=http://localhost:3000
# Set to false only when testing a server over plain HTTP
COOKIE_SECURE=true
```

#### Socket Server — `socket/.env`

```env
PORT=4000
```

> ⚠️ **Never commit `.env` files.** They are listed in `.gitignore`.

---

### Running the App

Open **3 separate terminals** and run each service:

**Terminal 1 — Backend** (port `8000`):
```bash
cd backend
npm run dev
```

**Terminal 2 — Socket Server** (port `4000`):
```bash
cd socket
node index.js
```

**Terminal 3 — Frontend** (port `3000`):
```bash
cd frontend
npm start
```

Then open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🔌 API Endpoints

All backend routes are prefixed with `/api/v2`.

| Resource | Base Route |
|---|---|
| Users | `/api/v2/user` |
| Shops | `/api/v2/shop` |
| Products | `/api/v2/product` |
| Events | `/api/v2/event` |
| Orders | `/api/v2/order` |
| Coupons | `/api/v2/coupon` |
| Conversations | `/api/v2/conversation` |
| Messages | `/api/v2/message` |
| Withdrawals | `/api/v2/withdraw` |

---

## 🗺️ Pages & Routes

### User Pages
| Route | Page |
|---|---|
| `/` | Home Page |
| `/login` | Login |
| `/sign-up` | Sign Up |
| `/activation/:token` | Account Activation |
| `/products` | All Products |
| `/product/:id` | Product Details |
| `/best-selling` | Best Selling |
| `/events` | Events & Promotions |
| `/faq` | FAQ |
| `/profile` | User Profile *(protected)* |
| `/checkout` | Checkout *(protected)* |
| `/payment` | Payment *(protected)* |
| `/order/success` | Order Success |
| `/user/order/:id` | Order Details *(protected)* |
| `/user/track/order/:id` | Track Order *(protected)* |
| `/inbox` | User Inbox *(protected)* |

### Seller / Shop Pages
| Route | Page |
|---|---|
| `/shop-create` | Create Shop |
| `/shop-login` | Shop Login |
| `/shop/:id` | Shop Home *(seller protected)* |
| `/dashboard` | Seller Dashboard *(seller protected)* |
| `/dashboard-create-product` | Create Product *(seller protected)* |
| `/dashboard-products` | All Products *(seller protected)* |
| `/dashboard-orders` | All Orders *(seller protected)* |
| `/dashboard-refunds` | Refund Orders *(seller protected)* |
| `/dashboard-create-event` | Create Event *(seller protected)* |
| `/dashboard-events` | All Events *(seller protected)* |
| `/dashboard-coupouns` | Coupons *(seller protected)* |
| `/dashboard-withdraw-money` | Withdraw Money *(seller protected)* |
| `/dashboard-messages` | Shop Inbox *(seller protected)* |
| `/settings` | Shop Settings *(seller protected)* |

---

## 👥 Team

**CAT304 — Group 3 | Universiti Sains Malaysia**

<img width="1897" height="881" alt="image" src="https://github.com/user-attachments/assets/27e500aa-f376-41e6-839d-07db2b4b9a8b" />
<img width="1917" height="882" alt="image" src="https://github.com/user-attachments/assets/0ad71e57-2384-46e0-9b6c-fa96fef7a013" />
<img width="1900" height="871" alt="image" src="https://github.com/user-attachments/assets/bcc95ac3-83bd-4c4a-a439-d6d762b37497" />
<img width="1890" height="877" alt="image" src="https://github.com/user-attachments/assets/01661fad-9a59-4453-810e-5f1920932910" />



---

## 📄 License

This project was developed for academic purposes as part of CAT304 at USM.

---

<p align="center">Made with ❤️ by CAT304 Group 3</p>
