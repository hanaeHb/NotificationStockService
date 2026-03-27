const { Kafka } = require("kafkajs");
const Notification = require("./models/notificationModel");
const emailService = require("./emailService");

const kafka = new Kafka({
    clientId: "notification-service",
    brokers: ["localhost:9092"]
});

const consumer = kafka.consumer({
    groupId: "notification-service-group"
});

const runConsumer = async () => {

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

            // ===============================
            // FOURNISSEUR REGISTERED
            // ===============================
            if (topic === "fournisseur-registered") {

                await Notification.create({

                    message:
                        `Fournisseur ${event.firstName} ${event.lastName} a créé un compte.`,

                    fournisseur: {
                        userId: event.userId,
                        firstName: event.firstName,
                        lastName: event.lastName,
                        email: event.email,
                        cin: event.cin,
                        phone: event.phone,
                        role: event.role,
                        cvPath: event.cvPath
                    },

                    niveau: "INFO",
                    statut: "NON_LUE"
                });

                await emailService.sendEmail(
                    event.email,
                    "Account Pending Verification",
                    "Your account is currently under review. We will notify you once it has been approved."
                );
            }

            // ===============================
            // FOURNISSEUR VALIDATED
            // ===============================
            if (topic === "fournisseur-validated") {

                await Notification.create({
                    message: `Fournisseur ${event.email} a été ${event.status}.`,
                    fournisseur: {
                        userId: event.userId,
                        email: event.email
                    },
                    niveau: event.status === "validated" ? "SUCCESS" : "ERROR",
                    statut: "NON_LUE"
                });

                const subject = event.status === "validated" ? "Compte validé" : "Compte refusé";

                let body = "";
                if (event.status === "validated") {
                    body = `Votre compte fournisseur a été validé. Connectez-vous ici: http://localhost:3000/login`;
                } else {
                    body = `Votre compte fournisseur a été refusé. Pour plus d'informations, contactez l'administrateur.`;
                }

                await emailService.sendEmail(event.email, subject, body);
            }
        }
    });
};

module.exports = runConsumer;