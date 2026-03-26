const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const notificationRoutes = require('./routes/notificationRoutes');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
const connectDB = require('./db');
const { Kafka } = require('kafkajs');
const Notification = require('./models/Notification');
const emailService = require('./Service/emailService');

const app = express();

// Middleware
app.use(bodyParser.json());
app.use(cors({
  origin: 'http://localhost:3000',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Connect MongoDB
connectDB();

// Swagger
const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Notification Microservice',
      version: '1.0.0',
      description: 'API pour gérer les notifications'
    },
    servers: [{ url: 'http://localhost:5003/api' }]
  },
  apis: ['./routes/*.js']
};
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerJsdoc(options)));

// Routes
app.use('/api/notifications', notificationRoutes);

// ==========================
// KAFKA CONSUMER
// ==========================

const kafka = new Kafka({
  clientId: "notification-service",
  brokers: ["localhost:9092"]
});

const consumer = kafka.consumer({
  groupId: "notification-group"
});

const runKafkaConsumer = async () => {

  await consumer.connect();

  await consumer.subscribe({
    topic: "fournisseur-registered",
    fromBeginning: false
  });

  await consumer.subscribe({
    topic: "fournisseur-validated",
    fromBeginning: false
  });

  await consumer.run({
    eachMessage: async ({ topic, message }) => {

      const event = JSON.parse(message.value.toString());

      console.log("📩 Kafka Event:", event);

      // ======================
      // REGISTERED
      // ======================
      if (topic === "fournisseur-registered") {

        await Notification.create({
          message: `Fournisseur ${event.firstName} ${event.lastName} a créé un compte.`,

          fournisseur: {
            userId: event.userId,
            firstName: event.firstName,
            lastName: event.lastName,
            email: event.email,
            role: event.role
          },

          niveau: "INFO",
          statut: "NON_LUE"
        });

        await emailService.sendEmail(
            event.email,
            "Compte en attente",
            "Votre compte est en attente de validation."
        );
      }

      // ======================
      // VALIDATED
      // ======================
      if (topic === "fournisseur-validated") {

        await Notification.create({
          message: `Fournisseur ${event.email} a été ${event.status}.`,

          fournisseur: {
            userId: event.userId,
            email: event.email
          },

          niveau: event.status === "validated"
              ? "SUCCESS"
              : "ERROR",

          statut: "NON_LUE"
        });

        const subject =
            event.status === "validated"
                ? "Compte validé"
                : "Compte refusé";

        const body =
            event.status === "validated"
                ? "Votre compte fournisseur a été validé."
                : "Votre compte fournisseur a été refusé.";

        await emailService.sendEmail(event.email, subject, body);
      }
    }
  });
};

runKafkaConsumer().catch(console.error);

// Start server
app.listen(5003, () => {
  console.log('Notification microservice running on port 5003');
});