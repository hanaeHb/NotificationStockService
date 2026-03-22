const Notification = require("../models/Notification");
const notificationModel = require("../models/notificationModel");

exports.getAll = async (req, res) => {
    try {
        const notifications = await Notification.find().sort({ dateAlerte: -1 });
        res.json({ requestedBy: req.user?.email, notifications });
    } catch (error) {
        res.status(500).json({ message: "Erreur fetching notifications", error: error.message });
    }
};

exports.getById = async (req, res) => {
    try {
        const notification = await Notification.findById(req.params.id);
        if (!notification) return res.status(404).json({ message: "Notification not found" });
        res.json(notification);
    } catch (error) {
        res.status(500).json({ message: "Erreur fetching notification", error: error.message });
    }
};

exports.create = async (req, res) => {
    try {
        const alerte = new notificationModel({
            message: req.body.message,
            niveau: req.body.niveau
        });

        const notifData = alerte.envoyerNotification();

        const notification = new Notification({
            message: notifData.message,
            niveau: notifData.niveau,
            dateAlerte: notifData.date
        });

        await notification.save();

        res.status(201).json({ message: "Notification créée", notification });
    } catch (error) {
        res.status(500).json({ message: "Erreur création notification", error: error.message });
    }
};

exports.markAsRead = async (req, res) => {
    try {
        const notification = await Notification.findByIdAndUpdate(
            req.params.id,
            { statut: "LUE" },
            { new: true }
        );

        if (!notification) return res.status(404).json({ message: "Notification not found" });
        res.json({ message: "Notification marked as read", notification });
    } catch (error) {
        res.status(500).json({ message: "Erreur update notification", error: error.message });
    }
};

exports.update = async (req, res) => {
    try {
        const { message, niveau } = req.body;
        const notification = await Notification.findById(req.params.id);
        if (!notification) return res.status(404).json({ message: "Notification not found" });

        if (message) notification.message = message;
        if (niveau) notification.niveau = niveau;

        await notification.save();
        res.json({ message: "Notification mise à jour", notification });
    } catch (error) {
        res.status(500).json({ message: "Erreur update notification", error: error.message });
    }
};

exports.delete = async (req, res) => {
    try {
        const notification = await Notification.findByIdAndDelete(req.params.id);
        if (!notification) return res.status(404).json({ message: "Notification not found" });
        res.json({ message: "Notification deleted" });
    } catch (error) {
        res.status(500).json({ message: "Erreur suppression notification", error: error.message });
    }
};