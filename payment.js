const express = require('express');
const axios = require('axios');
const router = express.Router();
const Payment = require('../models/Payment');

// Bakong API Config
const BAKONG_API_URL = 'https://api-bakong.nbc.gov.kh/v1/generate_deeplink_by_qr';
const MERCHANT_ID = "pichsomadeth_sorn1@bkrt";
const API_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJkYXRhIjp7ImlkIjoiYmFkZGZlNTc0NDQ4NDBhMiJ9LCJpYXQiOjE3NzA4MzM1MTIsImV4cCI6MTc3ODYwOTUxMn0.Xg5Ji-KuOMww3E7s2oeDFbz4UhsXp01arntrRyAnGIQ";

// POST /api/pay - Create a new payment
router.post('/pay', async (req, res) => {
  try {
    const { amount } = req.body;
    
    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Invalid amount' });
    }

    const orderId = `MADETH-${Date.now()}`;
    const externalId = orderId;

    // Call Bakong API
    let qrString = '';
    
    try {
      const response = await axios.post(
        BAKONG_API_URL,
        {
          merchantId: MERCHANT_ID,
          amount: amount,
          currency: "USD",
          storeName: "MADETH STORE",
          terminalId: "Web_Portal",
          externalId: externalId,
          billNumber: orderId.substring(0, 20) // Ensure not too long
        },
        {
          headers: {
            Authorization: `Bearer ${API_KEY}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.data && response.data.data) {
        qrString = response.data.data;
      } else {
        throw new Error("No data received from Bakong");
      }
    } catch (bakongError) {
      console.error("Bakong API Failed, generating fallback:", bakongError.message);
      // Fallback: This is a static KHQR string format for demonstration if API fails
      // In production, you MUST handle this failure gracefully
      qrString = `bakong://pay?merchant_id=${MERCHANT_ID}&amount=${amount}&currency=USD&bill_id=${orderId}`;
    }

    // Save to Database
    const payment = new Payment({
      orderId,
      amount,
      status: 'PENDING',
      externalId,
      qrString
    });

    await payment.save();

    res.json({
      orderId,
      amount,
      qrString
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server Error' });
  }
});

// GET /api/status/:orderId - Check payment status
router.get('/status/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;
    const payment = await Payment.findOne({ orderId });

    if (!payment) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // NOTE: In a real production environment, you would call Bakong's Check Transaction Status API here
    // or rely on a Webhook. Since we don't have a public webhook URL for localhost,
    // we return the database status which can be updated manually or via the simulate endpoint.
    
    res.json({ status: payment.status });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server Error' });
  }
});

// POST /api/simulate/:orderId - Force Success (For Testing)
router.post('/simulate/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;
    const payment = await Payment.findOne({ orderId });

    if (!payment) {
      return res.status(404).json({ error: 'Order not found' });
    }

    payment.status = 'SUCCESS';
    await payment.save();

    res.json({ success: true, status: 'SUCCESS' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server Error' });
  }
});

module.exports = router;
