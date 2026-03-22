class notificationModel {
    constructor({ idAlerte, message, dateAlerte, niveau }) {
        this.idAlerte = idAlerte;
        this.message = message;
        this.dateAlerte = dateAlerte || new Date();
        this.niveau = niveau;
    }

    envoyerNotification() {
        return {
            type: "ALERTE_STOCK",
            message: this.message,
            niveau: this.niveau,
            date: this.dateAlerte
        };
    }
}

module.exports = notificationModel;