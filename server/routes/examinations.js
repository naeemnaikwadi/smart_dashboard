const express = require('express');
const router = express.Router();
const Examination = require('../models/Examination');
const ExamResult = require('../models/ExamResult');
const { auth } = require('../middleware/auth');

// Get all examinations with filtering and pagination
router.get('/', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10, course, branch, semester, examType, status } = req.query;
    const filter = {};
    
    if (course) filter.course = course;
    if (branch) filter.branch = branch;
    if (semester) filter.semester = parseInt(semester);
    if (examType) filter.examType = examType;
    if (status) filter.examStatus = status;

    const examinations = await Examination.find(filter)
      .populate('createdBy', 'name email')
      .populate('invigilators', 'name email')
      .sort({ examDate: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Examination.countDocuments(filter);

    res.json({
      examinations,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get examination by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const examination = await Examination.findById(req.params.id)
      .populate('createdBy', 'name email')
      .populate('invigilators', 'name email');
    
    if (!examination) {
      return res.status(404).json({ message: 'Examination not found' });
    }

    res.json(examination);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create new examination
router.post('/', auth, async (req, res) => {
  try {
    if (!['admin', 'exam_controller', 'instructor'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized to create examinations' });
    }

    const examinationData = {
      ...req.body,
      createdBy: req.user.id
    };

    const examination = new Examination(examinationData);
    await examination.save();

    res.status(201).json(examination);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update examination
router.put('/:id', auth, async (req, res) => {
  try {
    if (!['admin', 'exam_controller', 'instructor'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const examination = await Examination.findById(req.params.id);
    if (!examination) {
      return res.status(404).json({ message: 'Examination not found' });
    }

    Object.assign(examination, req.body);
    await examination.save();

    res.json(examination);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update examination status
router.patch('/:id/status', auth, async (req, res) => {
  try {
    if (!['admin', 'exam_controller'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized to update examination status' });
    }

    const { status } = req.body;
    const examination = await Examination.findById(req.params.id);
    
    if (!examination) {
      return res.status(404).json({ message: 'Examination not found' });
    }

    examination.examStatus = status;
    await examination.save();

    res.json(examination);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Get examination results
router.get('/:id/results', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, grade } = req.query;
    const filter = { examId: req.params.id };
    
    if (status) filter.status = status;
    if (grade) filter.grade = grade;

    const results = await ExamResult.find(filter)
      .populate('admissionId', 'firstName lastName email')
      .populate('createdBy', 'name email')
      .populate('reviewedBy', 'name email')
      .sort({ marksObtained: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await ExamResult.countDocuments(filter);

    res.json({
      results,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Submit examination result
router.post('/:id/results', auth, async (req, res) => {
  try {
    if (!['admin', 'exam_controller', 'instructor'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized to submit results' });
    }

    const examination = await Examination.findById(req.params.id);
    if (!examination) {
      return res.status(404).json({ message: 'Examination not found' });
    }

    const resultData = {
      ...req.body,
      examId: req.params.id,
      totalMarks: examination.totalMarks,
      createdBy: req.user.id
    };

    const result = new ExamResult(resultData);
    await result.save();

    res.status(201).json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update examination result
router.put('/results/:resultId', auth, async (req, res) => {
  try {
    if (!['admin', 'exam_controller', 'instructor'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const result = await ExamResult.findById(req.params.resultId);
    if (!result) {
      return res.status(404).json({ message: 'Result not found' });
    }

    Object.assign(result, req.body);
    await result.save();

    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Publish results
router.patch('/:id/results/publish', auth, async (req, res) => {
  try {
    if (!['admin', 'exam_controller'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized to publish results' });
    }

    await ExamResult.updateMany(
      { examId: req.params.id },
      { 
        resultStatus: 'Published',
        publishedAt: new Date(),
        reviewedBy: req.user.id
      }
    );

    res.json({ message: 'Results published successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get examination statistics
router.get('/stats/overview', auth, async (req, res) => {
  try {
    const stats = await Examination.aggregate([
      {
        $group: {
          _id: '$examStatus',
          count: { $sum: 1 }
        }
      }
    ]);

    const totalExaminations = await Examination.countDocuments();
    const upcomingExams = await Examination.countDocuments({
      examDate: { $gte: new Date() },
      examStatus: 'Scheduled'
    });

    res.json({
      statusBreakdown: stats,
      totalExaminations,
      upcomingExams
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete examination
router.delete('/:id', auth, async (req, res) => {
  try {
    if (!['admin', 'exam_controller'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const examination = await Examination.findById(req.params.id);
    if (!examination) {
      return res.status(404).json({ message: 'Examination not found' });
    }

    // Check if there are results for this examination
    const resultsCount = await ExamResult.countDocuments({ examId: req.params.id });
    if (resultsCount > 0) {
      return res.status(400).json({ 
        message: 'Cannot delete examination with existing results' 
      });
    }

    await Examination.findByIdAndDelete(req.params.id);
    res.json({ message: 'Examination deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
