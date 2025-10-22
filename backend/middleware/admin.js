/**
 * Admin role check middleware
 * Must be used AFTER auth middleware
 * Checks if authenticated user has admin role
 */
const adminCheck = (req, res, next) => {
  // Check if user is attached (should be done by auth middleware first)
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required'
    });
  }

  // Check if user has admin role
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Admin access required. You do not have permission to access this resource.'
    });
  }

  // User is admin, proceed
  next();
};

module.exports = adminCheck;
