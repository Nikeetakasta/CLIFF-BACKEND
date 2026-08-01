const ContactMessage = require('../models/ContactMessage');

// @desc    Create new contact message
// @route   POST /api/contact
// @access  Public
exports.createMessage = async (req, res) => {
  try {
    const { name, email, subject, message } = req.body;

    if (!name || !email || !subject || !message) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields',
      });
    }

    const contactMessage = await ContactMessage.create({
      name,
      email,
      subject,
      message,
    });

    res.status(201).json({
      success: true,
      message: 'Your message has been sent successfully. We will get back to you soon!',
      data: {
        messageId: contactMessage.messageId || contactMessage.uuid,
        uuid: contactMessage.uuid || contactMessage.messageId,
        name: contactMessage.name,
        email: contactMessage.email,
        subject: contactMessage.subject,
        message: contactMessage.message,
        createdAt: contactMessage.createdAt,
      },
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Error creating contact message',
      error: error.message,
    });
  }
};
