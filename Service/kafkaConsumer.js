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
    await consumer.subscribe({ topic: "low-stock-alert", fromBeginning: false });
    await consumer.subscribe({ topic: "fournisseur-registered", fromBeginning: false });
    await consumer.subscribe({ topic: "fournisseur-validated", fromBeginning: false });
    await consumer.subscribe({ topic: 'replenishment-requested', fromBeginning: true });
    await consumer.subscribe({ topic: 'order-notifications', fromBeginning: true });

    await consumer.run({
        eachMessage: async ({ topic, message }) => {
            const event = JSON.parse(message.value.toString());
            console.log(`📩 Kafka Event from [${topic}]:`, event);

            // --- CASE 1: LOW STOCK ALERT ---
            if (topic === "low-stock-alert") {
                await Notification.create({
                    message: `⚠️ Alerte Stock: Le produit "${event.nom}" a atteint son seuil critique (${event.quantiteActuelle} restants). Veuillez informer le responsable d'achat.`,
                    niveau: "ERROR",
                    statut: "NON_LUE",
                    dateAlerte: new Date()
                });
                console.log("✅ Alerte stock enregistrée");
            }

            // --- CASE 2: FOURNISSEUR REGISTERED ---
            else if (topic === "fournisseur-registered") {
                await Notification.create({
                    message: `Fournisseur ${event.firstName} ${event.lastName} a créé un compte.`,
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

            // --- CASE 3: FOURNISSEUR VALIDATED ---
            else if (topic === "fournisseur-validated") {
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
                let body = event.status === "validated"
                    ? `Votre compte fournisseur a été validé. Connectez-vous ici: http://localhost:3000/login`
                    : `Votre compte fournisseur a été refusé. Pour plus d'informations, contactez l'administrateur.`;

                await emailService.sendEmail(event.email, subject, body);
            }

            else if (topic === 'replenishment-requested') {
                const newRequest = new Notification({
                    message: `Demand: ${event.productName} (${event.category}) requested by ${event.fromManager}`, 
                    productName: event.productName,
                    productId: event.productId,
                    requestedQty: event.requestedQty,
                    fromManager: event.fromManager,
                    category: event.category, 
                    niveau: "REPLENISHMENT_ORDER",
                    statut: "NON_LUE",
                    dateAlerte: new Date()
                });

                await newRequest.save();
                console.log(`Replenishment Request for ${event.category} saved to DB! ✅`);
            }

            else if (topic === "order-notifications") {
                const { email, product, quantity, orderId, message } = event;

                await Notification.create({
                    message: message || `Nouvelle commande: ${quantity}x ${product}`,
                    orderId: orderId,
                    niveau: "RFQ",
                    product: product,
                    quantity: quantity,
                    statut: "NON_LUE",
                    dateAlerte: new Date(),
                    type: "NEW_ORDER_REQUEST"
                });

                await emailService.sendEmail(
                    email,
                    "New Purchase Request (RFQ)",
                    `Hello, the manager requested a price for ${quantity} units of ${product}. 
                     Please log in to submit your price : http://localhost:3000/login`
                );

                console.log(`✅ Notification & Email sent to supplier: ${email}`);
            }
        }
    });
};

module.exports = runConsumer;