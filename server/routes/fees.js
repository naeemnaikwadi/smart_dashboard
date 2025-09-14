const express = require('express');
const router = express.Router();
const Fee = require('../models/Fee');
const { auth } = require('../middleware/auth');

// Get all fees with filtering and pagination
router.get('/', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10, studentId, course, branch, status, academicYear } = req.query;
    const filter = {};
    
    if (studentId) filter.studentId = studentId;
    if (course) filter.course = course;
    if (branch) filter.branch = branch;
    if (status) filter.feeStatus = status;
    if (academicYear) filter.academicYear = academicYear;

    const fees = await Fee.find(filter)
      .populate('admissionId', 'firstName lastName email')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Fee.countDocuments(filter);

    res.json({
      fees,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get fee by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const fee = await Fee.findById(req.params.id)
      .populate('admissionId', 'firstName lastName email phone')
      .populate('createdBy', 'name email');
    
    if (!fee) {
      return res.status(404).json({ message: 'Fee record not found' });
    }

    res.json(fee);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create new fee record
router.post('/', auth, async (req, res) => {
  try {
    const feeData = {
      ...req.body,
      createdBy: req.user.id
    };

    const fee = new Fee(feeData);
    await fee.save();

    res.status(201).json(fee);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update fee record
router.put('/:id', auth, async (req, res) => {
  try {
    const fee = await Fee.findById(req.params.id);
    
    if (!fee) {
      return res.status(404).json({ message: 'Fee record not found' });
    }

    // Check permissions
    if (!['admin', 'fee_manager', 'accountant'].includes(req.user.role) && 
        fee.createdBy.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    Object.assign(fee, req.body);
    await fee.save();

    res.json(fee);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Record payment
router.post('/:id/payment', auth, async (req, res) => {
  try {
    const { amount, paymentMethod, transactionId, notes } = req.body;
    
    if (!['admin', 'fee_manager', 'accountant'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized to record payments' });
    }

    const fee = await Fee.findById(req.params.id);
    if (!fee) {
      return res.status(404).json({ message: 'Fee record not found' });
    }

    const payment = {
      paymentId: `PAY_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      amount,
      paymentMethod,
      transactionId,
      notes,
      status: 'Completed'
    };

    fee.payments.push(payment);
    fee.paidAmount += amount;
    fee.pendingAmount = fee.totalAmount - fee.paidAmount;
    
    // Update fee status
    if (fee.pendingAmount <= 0) {
      fee.feeStatus = 'Paid';
    } else if (fee.paidAmount > 0) {
      fee.feeStatus = 'Partial';
    }

    await fee.save();

    res.json(fee);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Generate fee receipt
router.get('/:id/receipt', auth, async (req, res) => {
  try {
    const fee = await Fee.findById(req.params.id)
      .populate('admissionId', 'firstName lastName email phone');
    
    if (!fee) {
      return res.status(404).json({ message: 'Fee record not found' });
    }

    // Generate receipt data
    const receipt = {
      receiptNumber: `REC_${Date.now()}`,
      studentName: `${fee.admissionId.firstName} ${fee.admissionId.lastName}`,
      studentId: fee.studentId,
      course: fee.course,
      branch: fee.branch,
      semester: fee.semester,
      academicYear: fee.academicYear,
      totalAmount: fee.totalAmount,
      paidAmount: fee.paidAmount,
      pendingAmount: fee.pendingAmount,
      generatedAt: new Date(),
      generatedBy: req.user.name
    };

    res.json(receipt);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get fee statistics
router.get('/stats/overview', auth, async (req, res) => {
  try {
    const stats = await Fee.aggregate([
      {
        $group: {
          _id: '$feeStatus',
          count: { $sum: 1 },
          totalAmount: { $sum: '$totalAmount' },
          paidAmount: { $sum: '$paidAmount' },
          pendingAmount: { $sum: '$pendingAmount' }
        }
      }
    ]);

    const totalFees = await Fee.aggregate([
      {
        $group: {
          _id: null,
          totalAmount: { $sum: '$totalAmount' },
          paidAmount: { $sum: '$paidAmount' },
          pendingAmount: { $sum: '$pendingAmount' }
        }
      }
    ]);

    res.json({
      statusBreakdown: stats,
      totalFees: totalFees[0] || { totalAmount: 0, paidAmount: 0, pendingAmount: 0 }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete fee record
router.delete('/:id', auth, async (req, res) => {
  try {
    if (!['admin', 'fee_manager'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const fee = await Fee.findById(req.params.id);
    if (!fee) {
      return res.status(404).json({ message: 'Fee record not found' });
    }

    await Fee.findByIdAndDelete(req.params.id);
    res.json({ message: 'Fee record deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
