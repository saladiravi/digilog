const pool = require('../config/db');

// READ — raw scan history
exports.getAttendanceLogs = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT a.log_id, e.employee_name, a.punch_time, a.verify_mode
       FROM tbl_attendance_log a
       LEFT JOIN tbl_employee e ON a.employee_id = e.employee_id
       ORDER BY a.punch_time DESC
       LIMIT 100`
    );
    return res.status(200).json({ statusCode: 200, data: result.rows });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ statusCode: 500, message: 'Internal Server Error' });
  }
};

// READ — daily summary (punch in / punch out / late / absent)
// NOTE: no more syncAttendanceFromDevice() call here — with ADMS, punches
// arrive continuously as pushes (see routes/adms.js), so tbl_daily_attendance
// is already up to date by the time this is read. Nothing to pull anymore.
exports.getDailyAttendanceReport = async (req, res) => {
  const { date } = req.query;
  const targetDate = date || new Date().toISOString().split('T')[0];

  try {
    const result = await pool.query(
      `SELECT
         e.employee_id, e.employee_name, d.department_name,
         a.punch_in, a.punch_out, a.status, a.is_late
       FROM tbl_employee e
       LEFT JOIN tbl_daily_attendance a
         ON e.employee_id = a.employee_id AND a.attendance_date = $1
       LEFT JOIN tbl_department d ON e.department_id = d.department_id
       WHERE LOWER(e.status) = 'active'
       ORDER BY e.employee_name`,
      [targetDate]
    );

    return res.status(200).json({ statusCode: 200, date: targetDate, data: result.rows });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ statusCode: 500, message: 'Internal Server Error', error: error.message });
  }
};

// once-a-day batch — unchanged, this was never device-dependent
exports.markAbsentees = async (req, res) => {
  const { date } = req.body;
  const targetDate = date || new Date().toISOString().split('T')[0];

  try {
    const result = await pool.query(
      `INSERT INTO tbl_daily_attendance (employee_id, attendance_date, status)
       SELECT employee_id, $1, 'Absent'
       FROM tbl_employee
       WHERE LOWER(status) = 'active' AND enrolled = true
       AND employee_id NOT IN (
         SELECT employee_id FROM tbl_daily_attendance WHERE attendance_date = $1
       )
       RETURNING *`,
      [targetDate]
    );

    return res.status(200).json({
      statusCode: 200,
      message: 'Absentees marked',
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ statusCode: 500, message: 'Internal Server Error', error: error.message });
  }
};

// Unchanged logic, moved here as a standalone exported function so
// routes/adms.js can call it right after inserting a fresh punch —
// this replaces syncAttendanceFromDevice() as the trigger point.

//old one
// exports.updateDailySummary = async function updateDailySummary(employeeId, punchTime) {
//   if (!employeeId) return;

//   const punchesResult = await pool.query(
//     `SELECT punch_time
//      FROM tbl_attendance_log
//      WHERE employee_id = $1 AND DATE(punch_time) = DATE($2)
//      ORDER BY punch_time ASC`,
//     [employeeId, punchTime]
//   );

//   const punches = punchesResult.rows.map(r => r.punch_time);
//   if (punches.length === 0) return;

//   const officeStart = process.env.OFFICE_START_TIME || '09:30:00';

//   const rows = [];
//   for (let i = 0; i < punches.length; i += 2) {
//     const punchIn = punches[i];
//     const punchOut = punches[i + 1] || null;

//     const isLate = new Date(punchIn).toTimeString().slice(0, 8) > officeStart;
//     const status = isLate ? 'Late' : 'Present';

//     rows.push({ punchIn, punchOut, status, isLate });
//   }

//   await pool.query(
//     `DELETE FROM tbl_daily_attendance
//      WHERE employee_id = $1 AND attendance_date = DATE($2)`,
//     [employeeId, punchTime]
//   );

//   for (const row of rows) {
//     await pool.query(
//       `INSERT INTO tbl_daily_attendance
//         (employee_id, attendance_date, punch_in, punch_out, status, is_late)
//        VALUES ($1, DATE($2), $3, $4, $5, $6)`,
//       [employeeId, punchTime, row.punchIn, row.punchOut, row.status, row.isLate]
//     );
//   }
// };


//updated one holiday and leave
exports.updateDailySummary = async function updateDailySummary(employeeId, punchTime) {
  if (!employeeId) return;

  const attendanceDate = new Date(punchTime)
    .toISOString()
    .split('T')[0];

  // --------------------------------------------------
  // 1. Check Sunday
  // --------------------------------------------------
  const dateObj = new Date(`${attendanceDate}T00:00:00`);
  const dayOfWeek = dateObj.getDay();

  if (dayOfWeek === 0) {
    console.log(
      `[Attendance] ${attendanceDate} is Sunday. No attendance processing.`
    );
    return;
  }

  // --------------------------------------------------
  // 2. Check Event/Holiday
  // --------------------------------------------------
  const holidayResult = await pool.query(
    `SELECT event_id, event_title, event_type
     FROM tbl_event
     WHERE event_date = $1::date
       AND LOWER(event_type) = 'holiday'
     LIMIT 1`,
    [attendanceDate]
  );

  if (holidayResult.rows.length > 0) {
    console.log(
      `[Attendance] ${attendanceDate} is a holiday: ${holidayResult.rows[0].event_title}`
    );
    return;
  }

  // --------------------------------------------------
  // 3. Check Employee Approved Leave
  // --------------------------------------------------
  const leaveResult = await pool.query(
    `SELECT leave_id, leave_type, duration
     FROM tbl_leaves
     WHERE employee_id = $1
       AND status = 'Approved'
       AND from_date <= $2::date
       AND to_date >= $2::date
     LIMIT 1`,
    [employeeId, attendanceDate]
  );

  if (leaveResult.rows.length > 0) {

    await pool.query(
      `DELETE FROM tbl_daily_attendance
       WHERE employee_id = $1
         AND attendance_date = $2::date`,
      [employeeId, attendanceDate]
    );

    await pool.query(
      `INSERT INTO tbl_daily_attendance
        (employee_id, attendance_date, punch_in, punch_out, status, is_late)
       VALUES ($1, $2::date, NULL, NULL, 'Absent', false)`,
      [employeeId, attendanceDate]
    );

    console.log(
      `[Attendance] Employee ${employeeId} is on approved leave on ${attendanceDate}`
    );

    return;
  }

  // --------------------------------------------------
  // 4. Get Employee Role and Office Timing
  // --------------------------------------------------
  const employeeResult = await pool.query(
    `SELECT role
     FROM tbl_employee
     WHERE employee_id = $1`,
    [employeeId]
  );

  if (employeeResult.rows.length === 0) {
    console.log(`[Attendance] Employee ${employeeId} not found.`);
    return;
  }

  const employeeRole = (
    employeeResult.rows[0].role || ''
  ).trim().toLowerCase();

  const officeStart =
    employeeRole === 'intern'
      ? process.env.INTERN_START_TIME || '10:00:00'
      : process.env.OFFICE_START_TIME || '09:30:00';

  // --------------------------------------------------
  // 5. Get Biometric Punches
  // --------------------------------------------------
  const punchesResult = await pool.query(
    `SELECT punch_time
     FROM tbl_attendance_log
     WHERE employee_id = $1
       AND DATE(punch_time) = $2::date
     ORDER BY punch_time ASC`,
    [employeeId, attendanceDate]
  );

  const punches = punchesResult.rows.map(row => row.punch_time);

  // --------------------------------------------------
  // 6. No Punch = Do Nothing
  // --------------------------------------------------
  if (punches.length === 0) {
    return;
  }

  // --------------------------------------------------
  // 7. Process Punches Based on Employee Role
  // --------------------------------------------------
  const rows = [];

  for (let i = 0; i < punches.length; i += 2) {

    const punchIn = punches[i];
    const punchOut = punches[i + 1] || null;

    const punchInTime = new Date(punchIn)
      .toTimeString()
      .slice(0, 8);

    const isLate = punchInTime > officeStart;

    const status = isLate ? 'Late' : 'Present';

    rows.push({
      punchIn,
      punchOut,
      status,
      isLate
    });
  }

  // --------------------------------------------------
  // 8. Replace Daily Attendance
  // --------------------------------------------------
  await pool.query(
    `DELETE FROM tbl_daily_attendance
     WHERE employee_id = $1
       AND attendance_date = $2::date`,
    [employeeId, attendanceDate]
  );

  // --------------------------------------------------
  // 9. Insert Daily Attendance
  // --------------------------------------------------
  for (const row of rows) {

    await pool.query(
      `INSERT INTO tbl_daily_attendance
        (employee_id, attendance_date, punch_in, punch_out, status, is_late)
       VALUES ($1, $2::date, $3, $4, $5, $6)`,
      [
        employeeId,
        attendanceDate,
        row.punchIn,
        row.punchOut,
        row.status,
        row.isLate
      ]
    );
  }
};


exports.processTodayApprovedLeaves = async function () {
  const today = new Date().toISOString().split('T')[0];

  // Sunday → no processing
  const dateObj = new Date(`${today}T00:00:00`);

  if (dateObj.getDay() === 0) {
    console.log(`[Attendance] ${today} is Sunday.`);
    return;
  }

  // Check holiday
  const holidayResult = await pool.query(
    `SELECT event_id
     FROM tbl_event
     WHERE event_date = $1::date
       AND LOWER(event_type) = 'holiday'
     LIMIT 1`,
    [today]
  );

  if (holidayResult.rows.length > 0) {
    console.log(`[Attendance] ${today} is a holiday.`);
    return;
  }

  // Get employees who are on approved leave TODAY
  const leaveResult = await pool.query(
    `SELECT employee_id
     FROM tbl_leaves
     WHERE status = 'Approved'
       AND from_date <= $1::date
       AND to_date >= $1::date`,
    [today]
  );

  for (const leave of leaveResult.rows) {

    // Don't create duplicate attendance
    const existing = await pool.query(
      `SELECT 1
       FROM tbl_daily_attendance
       WHERE employee_id = $1
         AND attendance_date = $2::date
       LIMIT 1`,
      [leave.employee_id, today]
    );

    if (existing.rows.length > 0) {
      continue;
    }

    // Insert Absent ONLY for today
    await pool.query(
      `INSERT INTO tbl_daily_attendance
        (employee_id, attendance_date, punch_in, punch_out, status, is_late)
       VALUES ($1, $2::date, NULL, NULL, 'Absent', false)`,
      [leave.employee_id, today]
    );

    console.log(
      `[Attendance] Employee ${leave.employee_id} marked Absent for leave: ${today}`
    );
  }
};



// NOTE: no more syncAttendanceFromDevice() call — same reasoning as above
exports.getMonthlyAttendanceByEmployee = async (req, res) => {
  const { employee_id } = req.params;

  try {
    if (
      typeof employee_id !== "string" ||
      !/^[1-9]\d*$/.test(employee_id)
    ) {
      return res.status(400).json({
        statusCode: 400,
        message: "Valid employee ID is required",
      });
    }

    const employeeQuery = await pool.query(
      `SELECT
         e.employee_id,
         e.employee_name,
         e.department_id,
         d.department_name,
         e.designation,
         e.mobile_number,
         e.email,
         e.emp_code,
         e.status,
         e.joining_date,
         e.date_of_birth,
         e.device_user_id,
         e.relieving_date,
         CASE
           WHEN e.enrolled = true THEN 'Registered'
           ELSE 'Not Registered'
         END AS fingerprint_status,
         CASE
           WHEN s.salary_id IS NULL THEN NULL
           ELSE json_build_object(
             'salary_id', s.salary_id,
             'basic_salary', s.basic_salary,
             'annual_ctc', s.annual_ctc,
             'hra', s.hra,
             'travel_allowance', s.travel_allowance,
             'other_allowances', s.other_allowances,
             'pf_deduction', s.pf_deduction,
             'professional_tax', s.professional_tax,
             'other_deductions', s.other_deductions,
             'gross_salary', s.gross_salary,
             'total_deductions', s.total_deductions,
             'net_salary', s.net_salary,
             'effective_date', s.effective_date
           )
         END AS salary,
         CASE
           WHEN b.employee_id IS NULL THEN NULL
           ELSE json_build_object(
             'account_holder_name', b.account_holder_name,
             'bank_name', b.bank_name,
             'account_number', b.account_number,
             'ifsc_code', b.ifsc_code,
             'branch_name', b.branch_name
           )
         END AS bank_details
       FROM tbl_employee e
       LEFT JOIN tbl_department d
         ON d.department_id = e.department_id
       LEFT JOIN LATERAL (
         SELECT *
         FROM tbl_employee_salary es
         WHERE es.employee_id = e.employee_id
         ORDER BY es.effective_date DESC, es.salary_id DESC
         LIMIT 1
       ) s ON TRUE
       LEFT JOIN tbl_employee_bank_details b
         ON b.employee_id = e.employee_id
       WHERE e.employee_id = $1`,
      [Number(employee_id)]
    );

    if (employeeQuery.rowCount === 0) {
      return res.status(404).json({
        statusCode: 404,
        message: `Employee with ID ${employee_id} not found`,
      });
    }

    const result = await pool.query(
      `SELECT
         attendance_date,
         punch_in,
         punch_out,
         CASE
           WHEN punch_in IS NOT NULL AND punch_out IS NOT NULL
           THEN ROUND(
             (EXTRACT(EPOCH FROM (punch_out - punch_in)) / 3600.0)::numeric,
             2
           )
           ELSE 0
         END AS work_hours,
         status,
         is_late
       FROM tbl_daily_attendance
       WHERE employee_id = $1
         AND attendance_date >= date_trunc('month', CURRENT_DATE)::date
         AND attendance_date < (
           date_trunc('month', CURRENT_DATE) + INTERVAL '1 month'
         )::date
       ORDER BY attendance_date ASC`,
      [Number(employee_id)]
    );

    const summary = {
      present: result.rows.filter(
        (row) => row.status?.toLowerCase() === "present"
      ).length,
      late: result.rows.filter(
        (row) => row.status?.toLowerCase() === "late"
      ).length,
      absent: result.rows.filter(
        (row) => row.status?.toLowerCase() === "absent"
      ).length,
      total_marked_days: result.rows.length,
    };

    return res.status(200).json({
      statusCode: 200,
      message: "Employee monthly attendance and details fetched successfully",
      employee: employeeQuery.rows[0],
      month: new Date().toISOString().slice(0, 7),
      summary,
      attendance: result.rows,
    });
  } catch (error) {
    console.error("Get Monthly Attendance By Employee Error:", error);

    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
    });
  }
};