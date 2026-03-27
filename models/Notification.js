const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({

    message: String,

    fournisseur: {
        userId: Number,
        firstName: String,
        lastName: String,
        email: String,
        cin: String,
        phone: String,
        role: String,
        cvPath: String,
    },

    dateAlerte: {
        type: Date,
        default: Date.now
    },

    niveau: String,

    statut: {
        type: String,
        default: "NON_LUE"
    }

});

module.exports =
    mongoose.models.Notification ||
    mongoose.model("Notification", notificationSchema);