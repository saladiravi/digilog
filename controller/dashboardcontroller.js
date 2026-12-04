const pool = require("../config/db");

// exports.getDashboardData = async (req, res) => {
//   try {
//     const [
//       totalResult,
//       presentResult,
//       lateResult,
//       weeklyResult,
//       deptStrengthResult,
//       punchActivityResult,
//       deptOverviewResult,
//     ] = await Promise.all([
//       // Total active employees
//       pool.query(
//         `SELECT COUNT(*) AS total FROM tbl_employee WHERE status = 'Active'`,
//       ),

//       // Present today
//       pool.query(
//         `SELECT COUNT(DISTINCT employee_id) AS present
//                  FROM tbl_daily_attendance
//                  WHERE attendance_date = CURRENT_DATE`,
//       ),

//       // Late today
//       pool.query(
//         `SELECT COUNT(DISTINCT employee_id) AS late
//                  FROM tbl_daily_attendance
//                  WHERE attendance_date = CURRENT_DATE AND is_late = true`,
//       ),

//       // Weekly trend (last 7 days)
//       pool.query(
//         `SELECT
//                     attendance_date,
//                     COUNT(DISTINCT employee_id) FILTER (WHERE is_late = true) AS late,
//                     COUNT(DISTINCT employee_id) AS present
//                  FROM tbl_daily_attendance
//                  WHERE attendance_date >= CURRENT_DATE - INTERVAL '6 days'
//                    AND attendance_date <= CURRENT_DATE
//                  GROUP BY attendance_date
//                  ORDER BY attendance_date ASC`,
//       ),

//       // Department-wise strength
//       pool.query(
//         `SELECT d.department_id, d.department_name AS department_name,
//                         COUNT(e.employee_id) AS employee_count
//                  FROM tbl_department d
//                  LEFT JOIN tbl_employee e
//                    ON e.department_id = d.department_id AND e.status = 'Active'
//                  GROUP BY d.department_id, d.department_name
//                  ORDER BY employee_count DESC`,
//       ),

//       // Today's punch activity (live feed)
//       pool.query(
//         `SELECT e.employee_id, e.employee_name, d.department_name AS department_name,
//                         a.punch_in, a.is_late
//                  FROM tbl_daily_attendance a
//                  JOIN tbl_employee e ON e.employee_id = a.employee_id
//                  JOIN tbl_department d ON d.department_id = e.department_id
//                  WHERE a.attendance_date = CURRENT_DATE
//                  ORDER BY a.punch_in DESC
//                  LIMIT 10`,
//       ),

//       // Departments overview (head + count)
//       pool.query(
//         `SELECT d.department_id, d.department_name AS department_name, d.department_head,
//                         COUNT(e.employee_id) AS employee_count
//                  FROM tbl_department d
//                  LEFT JOIN tbl_employee e
//                    ON e.department_id = d.department_id AND e.status = 'Active'
//                  GROUP BY d.department_id, d.department_name, d.department_head
//                  ORDER BY d.department_name ASC`,
//       ),
//     ]);

//     // ── Summary cards ──
//     const total = parseInt(totalResult.rows[0].total, 10);
//     const present = parseInt(presentResult.rows[0].present, 10);
//     const late = parseInt(lateResult.rows[0].late, 10);
//     const absent = total - present;

//     // ── Weekly trend: fill all 7 days even if some have zero data ──
//     const trendMap = {};
//     weeklyResult.rows.forEach((row) => {
//       const dateKey = row.attendance_date.toISOString().split("T")[0];
//       trendMap[dateKey] = {
//         present: parseInt(row.present, 10),
//         late: parseInt(row.late, 10),
//       };
//     });

//     const weeklyTrend = [];
//     for (let i = 6; i >= 0; i--) {
//       const d = new Date();
//       d.setDate(d.getDate() - i);
//       const dateKey = d.toISOString().split("T")[0];
//       const dayData = trendMap[dateKey] || { present: 0, late: 0 };

//       weeklyTrend.push({
//         date: dateKey,
//         day: d.toLocaleDateString("en-US", { weekday: "short" }),
//         present: dayData.present,
//         late: dayData.late,
//         absent: total - dayData.present,
//       });
//     }

//     // ── Department strength ──
//     const departmentStrength = deptStrengthResult.rows.map((row) => ({
//       department: row.department_name,
//       count: parseInt(row.employee_count, 10),
//     }));

//     // ── Punch activity ──
//     const punchActivity = punchActivityResult.rows.map((row) => {
//       const initials = row.employee_name
//         .split(" ")
//         .map((n) => n[0])
//         .join("")
//         .toUpperCase()
//         .slice(0, 2);

//       return {
//         employeeId: row.employee_id,
//         employeeName: row.employee_name,
//         initials,
//         department: row.department_name,
//         punchInTime: new Date(row.punch_in).toLocaleTimeString("en-US", {
//           hour: "2-digit",
//           minute: "2-digit",
//           hour12: true,
//         }),
//         status: row.is_late ? "Late" : "On Time",
//       };
//     });

//     // ── Departments overview ──
//     const departmentsOverview = deptOverviewResult.rows.map((row) => ({
//       departmentId: row.department_id,
//       departmentName: row.department_name,
//       head: row.head_name,
//       employeeCount: parseInt(row.employee_count, 10),
//     }));

//     return res.status(200).json({
//       statusCode: 200,
//       data: {
//         summary: {
//           totalEmployees: total,
//           presentToday: present,
//           absentToday: absent < 0 ? 0 : absent,
//           lateArrivals: late,
//         },
//         weeklyTrend,
//         departmentStrength,
//         punchActivity,
//         departmentsOverview,
//       },
//     });
//   } catch (error) {
//     console.error("Dashboard Data Error:", error);
//     return res
//       .status(500)
//       .json({ statusCode: 500, message: "Internal server error" });
//   }
// };


exports.getDashboardData = async (req, res) => {
  try {
    const [
      totalResult,
      presentResult,
      lateResult,
      absentResult,
      weeklyResult,
      deptStrengthResult,
      punchActivityResult,
      deptOverviewResult,
    ] = await Promise.all([

      // Total active employees
      pool.query(`
        SELECT COUNT(*) AS total
        FROM tbl_employee
        WHERE status = 'Active'
      `),

      // Present today
      pool.query(`
        SELECT COUNT(DISTINCT employee_id) AS present
        FROM tbl_daily_attendance
        WHERE attendance_date = CURRENT_DATE
          AND status = 'Present'
      `),

      // Late today
      pool.query(`
        SELECT COUNT(DISTINCT employee_id) AS late
        FROM tbl_daily_attendance
        WHERE attendance_date = CURRENT_DATE
          AND status = 'Late'
      `),

      // Absent today - ONLY from status = Absent
      pool.query(`
        SELECT COUNT(DISTINCT employee_id) AS absent
        FROM tbl_daily_attendance
        WHERE attendance_date = CURRENT_DATE
          AND status = 'Absent'
      `),

      // Weekly trend
      pool.query(`
        SELECT
          attendance_date,

          COUNT(DISTINCT employee_id)
            FILTER (WHERE status IN ('Present', 'Late')) AS present,

          COUNT(DISTINCT employee_id)
            FILTER (WHERE status = 'Late') AS late,

          COUNT(DISTINCT employee_id)
            FILTER (WHERE status = 'Absent') AS absent

        FROM tbl_daily_attendance

        WHERE attendance_date >= CURRENT_DATE - INTERVAL '6 days'
          AND attendance_date <= CURRENT_DATE

        GROUP BY attendance_date
        ORDER BY attendance_date ASC
      `),

      // Department-wise strength
      pool.query(`
        SELECT
          d.department_id,
          d.department_name AS department_name,
          COUNT(e.employee_id) AS employee_count

        FROM tbl_department d

        LEFT JOIN tbl_employee e
          ON e.department_id = d.department_id
          AND e.status = 'Active'

        GROUP BY d.department_id, d.department_name
        ORDER BY employee_count DESC
      `),

      // Today's punch activity
      pool.query(`
        SELECT
          e.employee_id,
          e.employee_name,
          d.department_name AS department_name,
          a.punch_in,
          a.is_late

        FROM tbl_daily_attendance a

        JOIN tbl_employee e
          ON e.employee_id = a.employee_id

        JOIN tbl_department d
          ON d.department_id = e.department_id

        WHERE a.attendance_date = CURRENT_DATE
          AND a.status IN ('Present', 'Late')
          AND a.punch_in IS NOT NULL

        ORDER BY a.punch_in DESC
        LIMIT 10
      `),

      // Departments overview
      pool.query(`
        SELECT
          d.department_id,
          d.department_name AS department_name,
          d.department_head,
          COUNT(e.employee_id) AS employee_count

        FROM tbl_department d

        LEFT JOIN tbl_employee e
          ON e.department_id = d.department_id
          AND e.status = 'Active'

        GROUP BY
          d.department_id,
          d.department_name,
          d.department_head

        ORDER BY d.department_name ASC
      `),
    ]);

    // --------------------------------------------------
    // Summary cards
    // --------------------------------------------------

    const total = parseInt(totalResult.rows[0].total, 10);
    const present = parseInt(presentResult.rows[0].present, 10);
    const late = parseInt(lateResult.rows[0].late, 10);
    const absent = parseInt(absentResult.rows[0].absent, 10);

    // --------------------------------------------------
    // Weekly trend
    // --------------------------------------------------

    const trendMap = {};

    weeklyResult.rows.forEach((row) => {
      const dateKey =
        row.attendance_date instanceof Date
          ? row.attendance_date.toISOString().split("T")[0]
          : row.attendance_date;

      trendMap[dateKey] = {
        present: parseInt(row.present, 10),
        late: parseInt(row.late, 10),
        absent: parseInt(row.absent, 10),
      };
    });

    const weeklyTrend = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);

      const dateKey = d.toISOString().split("T")[0];

      const dayData = trendMap[dateKey] || {
        present: 0,
        late: 0,
        absent: 0,
      };

      weeklyTrend.push({
        date: dateKey,
        day: d.toLocaleDateString("en-US", {
          weekday: "short",
        }),
        present: dayData.present,
        late: dayData.late,
        absent: dayData.absent,
      });
    }

    // --------------------------------------------------
    // Department strength
    // --------------------------------------------------

    const departmentStrength = deptStrengthResult.rows.map((row) => ({
      department: row.department_name,
      count: parseInt(row.employee_count, 10),
    }));

    // --------------------------------------------------
    // Punch activity
    // --------------------------------------------------

    const punchActivity = punchActivityResult.rows.map((row) => {
      const initials = row.employee_name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);

      return {
        employeeId: row.employee_id,
        employeeName: row.employee_name,
        initials,
        department: row.department_name,

        punchInTime: new Date(row.punch_in).toLocaleTimeString(
          "en-US",
          {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
          }
        ),

        status: row.is_late ? "Late" : "On Time",
      };
    });

    // --------------------------------------------------
    // Departments overview
    // --------------------------------------------------

    const departmentsOverview = deptOverviewResult.rows.map((row) => ({
      departmentId: row.department_id,
      departmentName: row.department_name,
      head: row.department_head,
      employeeCount: parseInt(row.employee_count, 10),
    }));

    // --------------------------------------------------
    // Response
    // --------------------------------------------------

    return res.status(200).json({
      statusCode: 200,

      data: {
        summary: {
          totalEmployees: total,
          presentToday: present,
          absentToday: absent,
          lateArrivals: late,
        },

        weeklyTrend,

        departmentStrength,

        punchActivity,

        departmentsOverview,
      },
    });

  } catch (error) {
    console.error("Dashboard Data Error:", error);

    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
    });
  }
};
// exports.getAttendanceReport = async (req, res) => {
//   try {
//     const {
//       date, // 'YYYY-MM-DD' — single day filter
//       month, // 'YYYY-MM' — whole month filter
//       employee_id, // filter by specific employee
//       search, // employee name search
//     } = req.query;

//     // ── Resolve date range ──
//     let startDate, endDate;

//     if (date) {
//       startDate = date;
//       endDate = date;
//     } else if (month) {
//       startDate = `${month}-01`;
//       const [y, m] = month.split("-").map(Number);
//       const lastDay = new Date(y, m, 0).getDate();
//       endDate = `${month}-${String(lastDay).padStart(2, "0")}`;
//     } else {
//       const today = new Date().toISOString().split("T")[0];
//       startDate = today;
//       endDate = today;
//     }

//     // const totalDays =
//     //     (new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24) + 1;
//     let totalDays =
//       (new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24) + 1;

//     // Do not count future days as absent
//     const today = new Date().toISOString().split("T")[0];

//     if (endDate > today) {
//       const effectiveEndDate = today;

//       if (startDate <= effectiveEndDate) {
//         totalDays =
//           (new Date(effectiveEndDate) - new Date(startDate)) /
//             (1000 * 60 * 60 * 24) +
//           1;
//       } else {
//         totalDays = 0;
//       }
//     }
//     // ── Employee-only filters (employee_id, search) — used standalone, no date params ──
//     const employeeFilters = [`e.status = 'Active'`];
//     const employeeParams = [];
//     let empParamIndex = 1;

//     if (employee_id) {
//       employeeFilters.push(`e.employee_id = $${empParamIndex}`);
//       employeeParams.push(employee_id);
//       empParamIndex++;
//     }

//     if (search) {
//       employeeFilters.push(`e.employee_name ILIKE $${empParamIndex}`);
//       employeeParams.push(`%${search}%`);
//       empParamIndex++;
//     }

//     const employeeWhere = employeeFilters.join(" AND ");

//     // ── Filters again but offset by 2, for queries that ALSO take $1/$2 as date range ──
//     const employeeFiltersWithDate = [`e.status = 'Active'`];
//     const dateAndEmployeeParams = [startDate, endDate];
//     let combinedIndex = 3;

//     if (employee_id) {
//       employeeFiltersWithDate.push(`e.employee_id = $${combinedIndex}`);
//       dateAndEmployeeParams.push(employee_id);
//       combinedIndex++;
//     }

//     if (search) {
//       employeeFiltersWithDate.push(`e.employee_name ILIKE $${combinedIndex}`);
//       dateAndEmployeeParams.push(`%${search}%`);
//       combinedIndex++;
//     }

//     const employeeWhereWithDate = employeeFiltersWithDate.join(" AND ");

//     // ── Summary cards (Present / Absent / Late / Total Hours) ──
//     const summaryQuery = `
//             WITH day_agg AS (
//                 SELECT
//                     a.employee_id,
//                     a.attendance_date,
//                     MIN(a.punch_in) AS first_in,
//                     SUM(
//                         CASE WHEN a.punch_out IS NOT NULL
//                              THEN EXTRACT(EPOCH FROM (a.punch_out - a.punch_in)) / 3600.0
//                              ELSE 0 END
//                     ) AS hours
//                 FROM tbl_daily_attendance a
//                 JOIN tbl_employee e ON e.employee_id = a.employee_id
//                 WHERE a.attendance_date BETWEEN $1 AND $2
//                   AND ${employeeWhereWithDate}
//                 GROUP BY a.employee_id, a.attendance_date
//             )
//             SELECT
//                 COUNT(*) AS present_days,
//                 COUNT(*) FILTER (
//                     WHERE first_in::time > '09:30:00'::time
//                 ) AS late_days,
//                 COALESCE(SUM(hours), 0) AS total_hours
//             FROM day_agg
//         `;

//     const summaryResult = await pool.query(summaryQuery, dateAndEmployeeParams);
//     const presentDays = parseInt(summaryResult.rows[0].present_days, 10);
//     const lateDays = parseInt(summaryResult.rows[0].late_days, 10);
//     const totalHours = parseFloat(summaryResult.rows[0].total_hours);

//     // ── Total active employees matching filters (no date params needed) ──
//     const totalEmployeesResult = await pool.query(
//       `SELECT COUNT(*) AS cnt FROM tbl_employee e WHERE ${employeeWhere}`,
//       employeeParams,
//     );
//     const totalEmployees = parseInt(totalEmployeesResult.rows[0].cnt, 10);
//     const totalPossibleDays = totalEmployees * totalDays;
//     const absentDays = totalPossibleDays - presentDays;

//     // ── Per-employee table (no pagination — frontend handles it) ──
//     const tableQuery = `
//             WITH day_agg AS (
//                 SELECT
//                     a.employee_id,
//                     a.attendance_date,
//                     MIN(a.punch_in) AS first_in,
//                     SUM(
//                         CASE WHEN a.punch_out IS NOT NULL
//                              THEN EXTRACT(EPOCH FROM (a.punch_out - a.punch_in)) / 3600.0
//                              ELSE 0 END
//                     ) AS hours
//                 FROM tbl_daily_attendance a
//                 WHERE a.attendance_date BETWEEN $1 AND $2
//                 GROUP BY a.employee_id, a.attendance_date
//             ),
//             per_employee AS (
//                 SELECT
//                     e.employee_id,
//                     e.employee_name,
//                     d.department_name,
//                     COUNT(da.attendance_date) AS present,
//                     COUNT(da.attendance_date) FILTER (
//                         WHERE da.first_in::time > '09:30:00'::time
//                     ) AS late,
//                     COALESCE(SUM(da.hours), 0) AS hours
//                 FROM tbl_employee e
//                 JOIN tbl_department d ON d.department_id = e.department_id
//                 LEFT JOIN day_agg da ON da.employee_id = e.employee_id
//                 WHERE ${employeeWhereWithDate}
//                 GROUP BY e.employee_id, e.employee_name, d.department_name
//             )
//             SELECT *,
//                    (${totalDays} - present) AS absent
//             FROM per_employee
//             ORDER BY employee_name ASC
//         `;

//     const tableResult = await pool.query(tableQuery, dateAndEmployeeParams);

//     const employees = tableResult.rows.map((row) => {
//       const initials = row.employee_name
//         .split(" ")
//         .map((n) => n[0])
//         .join("")
//         .toUpperCase()
//         .slice(0, 2);

//       const absent = parseInt(row.absent, 10);

//       return {
//         employeeId: row.employee_id,
//         employeeName: row.employee_name,
//         initials,
//         department: row.department_name,
//         present: parseInt(row.present, 10),
//         late: parseInt(row.late, 10),
//         absent: absent < 0 ? 0 : absent,
//         hours: parseFloat(row.hours).toFixed(1),
//       };
//     });

//     return res.status(200).json({
//       statusCode: 200,
//       data: {
//         filters: {
//           startDate,
//           endDate,
//           employee_id: employee_id || null,
//           search: search || null,
//         },
//         summary: {
//           present: presentDays,
//           absent: absentDays < 0 ? 0 : absentDays,
//           late: lateDays,
//           totalWorkingHours: totalHours.toFixed(1),
//         },
//         employees,
//       },
//     });
//   } catch (error) {
//     console.error("Attendance Report Error:", error);
//     return res
//       .status(500)
//       .json({ statusCode: 500, message: "Internal server error" });
//   }
// };



// exports.getAttendanceReport = async (req, res) => {
//   try {
//     const {
//       date,
//       month,
//       employee_id,
//       search,
//     } = req.query;

//     // --------------------------------------------------
//     // Resolve date range
//     // --------------------------------------------------
//     let startDate, endDate;

//     if (date) {
//       startDate = date;
//       endDate = date;
//     } else if (month) {
//       startDate = `${month}-01`;

//       const [y, m] = month.split("-").map(Number);
//       const lastDay = new Date(y, m, 0).getDate();

//       endDate = `${month}-${String(lastDay).padStart(2, "0")}`;
//     } else {
//       const today = new Date().toISOString().split("T")[0];

//       startDate = today;
//       endDate = today;
//     }

//     // --------------------------------------------------
//     // Do not count future dates
//     // --------------------------------------------------
//     const today = new Date().toISOString().split("T")[0];

//     let effectiveEndDate = endDate;

//     if (endDate > today) {
//       effectiveEndDate = today;
//     }

//     let totalDays = 0;

//     if (startDate <= effectiveEndDate) {
//       totalDays =
//         (new Date(effectiveEndDate) - new Date(startDate)) /
//           (1000 * 60 * 60 * 24) +
//         1;
//     }

//     // --------------------------------------------------
//     // Employee filters
//     // --------------------------------------------------
//     const employeeFilters = [`e.status = 'Active'`];
//     const employeeParams = [];

//     let empParamIndex = 1;

//     if (employee_id) {
//       employeeFilters.push(`e.employee_id = $${empParamIndex}`);
//       employeeParams.push(employee_id);
//       empParamIndex++;
//     }

//     if (search) {
//       employeeFilters.push(
//         `e.employee_name ILIKE $${empParamIndex}`
//       );

//       employeeParams.push(`%${search}%`);
//       empParamIndex++;
//     }

//     const employeeWhere = employeeFilters.join(" AND ");

//     // --------------------------------------------------
//     // Filters with dates
//     // --------------------------------------------------
//     const employeeFiltersWithDate = [`e.status = 'Active'`];

//     const dateAndEmployeeParams = [
//       startDate,
//       effectiveEndDate,
//     ];

//     let combinedIndex = 3;

//     if (employee_id) {
//       employeeFiltersWithDate.push(
//         `e.employee_id = $${combinedIndex}`
//       );

//       dateAndEmployeeParams.push(employee_id);
//       combinedIndex++;
//     }

//     if (search) {
//       employeeFiltersWithDate.push(
//         `e.employee_name ILIKE $${combinedIndex}`
//       );

//       dateAndEmployeeParams.push(`%${search}%`);
//       combinedIndex++;
//     }

//     const employeeWhereWithDate =
//       employeeFiltersWithDate.join(" AND ");

//     // --------------------------------------------------
//     // Summary
//     // --------------------------------------------------
//     const summaryQuery = `
//       SELECT
//       COUNT(DISTINCT a.employee_id)
//         FILTER (WHERE a.status = 'Present')
//         AS present_days,

//         COUNT(DISTINCT a.employee_id)
//           FILTER (WHERE a.status = 'Late')
//           AS late_days,

//         COUNT(DISTINCT a.employee_id)
//           FILTER (WHERE a.status = 'Absent')
//           AS absent_days,

//         COALESCE(
//           SUM(
//             CASE
//               WHEN a.punch_in IS NOT NULL
//                AND a.punch_out IS NOT NULL
//               THEN EXTRACT(
//                 EPOCH FROM (a.punch_out - a.punch_in)
//               ) / 3600.0
//               ELSE 0
//             END
//           ),
//           0
//         ) AS total_hours

//       FROM tbl_daily_attendance a

//       JOIN tbl_employee e
//         ON e.employee_id = a.employee_id

//       WHERE a.attendance_date BETWEEN $1 AND $2
//         AND ${employeeWhereWithDate}
//     `;

//     const summaryResult = await pool.query(
//       summaryQuery,
//       dateAndEmployeeParams
//     );

//     const presentDays = parseInt(
//       summaryResult.rows[0].present_days || 0,
//       10
//     );

//     const lateDays = parseInt(
//       summaryResult.rows[0].late_days || 0,
//       10
//     );

//     const absentDays = parseInt(
//       summaryResult.rows[0].absent_days || 0,
//       10
//     );

//     const totalHours = parseFloat(
//       summaryResult.rows[0].total_hours || 0
//     );

//     // --------------------------------------------------
//     // Total active employees
//     // --------------------------------------------------
//     const totalEmployeesResult = await pool.query(
//       `SELECT COUNT(*) AS cnt
//        FROM tbl_employee e
//        WHERE ${employeeWhere}`,
//       employeeParams
//     );

//     const totalEmployees = parseInt(
//       totalEmployeesResult.rows[0].cnt,
//       10
//     );

//     // --------------------------------------------------
//     // Per employee attendance
//     // --------------------------------------------------
//     const tableQuery = `
//       SELECT
//         e.employee_id,
//         e.employee_name,
//         d.department_name,

//         COUNT(a.attendance_date)
//           FILTER (
//             WHERE a.status IN ('Present', 'Late')
//           ) AS present,

//         COUNT(a.attendance_date)
//           FILTER (
//             WHERE a.status = 'Late'
//           ) AS late,

//         COUNT(a.attendance_date)
//           FILTER (
//             WHERE a.status = 'Absent'
//           ) AS absent,

//         COALESCE(
//           SUM(
//             CASE
//               WHEN a.punch_in IS NOT NULL
//                AND a.punch_out IS NOT NULL
//               THEN EXTRACT(
//                 EPOCH FROM (a.punch_out - a.punch_in)
//               ) / 3600.0
//               ELSE 0
//             END
//           ),
//           0
//         ) AS hours

//       FROM tbl_employee e

//       JOIN tbl_department d
//         ON d.department_id = e.department_id

//       LEFT JOIN tbl_daily_attendance a
//         ON a.employee_id = e.employee_id
//         AND a.attendance_date BETWEEN $1 AND $2

//       WHERE ${employeeWhereWithDate}

//       GROUP BY
//         e.employee_id,
//         e.employee_name,
//         d.department_name

//       ORDER BY e.employee_name ASC
//     `;

//     const tableResult = await pool.query(
//       tableQuery,
//       dateAndEmployeeParams
//     );

//     const employees = tableResult.rows.map((row) => {
//       const initials = row.employee_name
//         .split(" ")
//         .map((n) => n[0])
//         .join("")
//         .toUpperCase()
//         .slice(0, 2);

//       return {
//         employeeId: row.employee_id,
//         employeeName: row.employee_name,
//         initials,
//         department: row.department_name,

//         present: parseInt(row.present || 0, 10),

//         late: parseInt(row.late || 0, 10),

//         absent: parseInt(row.absent || 0, 10),

//         hours: parseFloat(row.hours || 0).toFixed(1),
//       };
//     });

//     return res.status(200).json({
//       statusCode: 200,

//       data: {
//         filters: {
//           startDate,
//           endDate,
//           employee_id: employee_id || null,
//           search: search || null,
//         },

//         summary: {
//           present: presentDays,
//           absent: absentDays,
//           late: lateDays,
//           totalWorkingHours: totalHours.toFixed(1),
//         },

//         employees,
//       },
//     });

//   } catch (error) {
//     console.error("Attendance Report Error:", error);

//     return res.status(500).json({
//       statusCode: 500,
//       message: "Internal server error",
//     });
//   }
// };



exports.getAttendanceReport = async (req, res) => {
  try {
    const {
      from_date,
      to_date,
      employee_id,
      search,
    } = req.query;

    const role = req.user?.role;
    const loggedInEmployeeId = req.user?.employee_id;

    if (!loggedInEmployeeId) {
      return res.status(401).json({
        statusCode: 401,
        success: false,
        message: "Invalid authentication token"
      });
    }

    // --------------------------------------------------
    // 1. Resolve date range
    // --------------------------------------------------
    const today = new Date().toISOString().split("T")[0];

    const startDate = from_date || to_date || today;
    const endDate = to_date || today;

    // --------------------------------------------------
    // 2. Do not count future dates
    // --------------------------------------------------
    const effectiveEndDate =
      endDate > today ? today : endDate;

    // --------------------------------------------------
    // 3. CollegeAdmin restriction
    // --------------------------------------------------
    let collegeName = null;

    if (role === "CollegeAdmin") {

      const collegeResult = await pool.query(
        `SELECT d.college_name
         FROM public.tbl_employee e
         JOIN public.tbl_department d
           ON d.department_id = e.department_id
         WHERE e.employee_id = $1
           AND e.role = 'CollegeAdmin'`,
        [loggedInEmployeeId]
      );

      if (!collegeResult.rows.length) {
        return res.status(403).json({
          statusCode: 403,
          success: false,
          message: "College information not found"
        });
      }

      collegeName = collegeResult.rows[0].college_name;

      if (!collegeName) {
        return res.status(400).json({
          statusCode: 400,
          success: false,
          message: "College not assigned"
        });
      }
    }

    // --------------------------------------------------
    // 4. Invalid or future date range
    // --------------------------------------------------
    if (startDate > effectiveEndDate) {
      return res.status(200).json({
        statusCode: 200,
        success: true,
        data: {
          filters: {
            from_date: startDate,
            to_date: endDate,
            effectiveEndDate,
            employee_id: role === "CollegeAdmin"
              ? null
              : employee_id || null,
            search: search || null,
            college: collegeName
          },

          summary: {
            present: 0,
            absent: 0,
            late: 0,
            totalWorkingHours: "0.0"
          },

          employees: []
        }
      });
    }

    // --------------------------------------------------
    // 5. Employee filters
    // --------------------------------------------------
    const employeeFilters = [
      `e.status = 'Active'`
    ];

    const params = [
      startDate,
      effectiveEndDate
    ];

    let idx = 3;

    // CollegeAdmin restriction
    if (role === "CollegeAdmin") {

      employeeFilters.push(
        `d.college_name = $${idx}`
      );

      params.push(collegeName);
      idx++;

      employeeFilters.push(
        `LOWER(e.role) IN ('intern', 'employee')`
      );
    }

    // Employee filter
    if (employee_id && role !== "CollegeAdmin") {
      employeeFilters.push(
        `e.employee_id = $${idx}`
      );

      params.push(employee_id);
      idx++;
    }

    // Search filter
    if (search) {
      employeeFilters.push(
        `e.employee_name ILIKE $${idx}`
      );

      params.push(`%${search}%`);
      idx++;
    }

    const employeeWhere = employeeFilters.join(" AND ");

    // --------------------------------------------------
    // 6. Aggregate attendance per employee per day
    // --------------------------------------------------
    const attendanceCTE = `
      WITH daily_attendance AS (
        SELECT
          da.employee_id,
          da.attendance_date,

          CASE
            WHEN BOOL_OR(da.status = 'Late') THEN 'Late'
            WHEN BOOL_OR(da.status = 'Present') THEN 'Present'
            ELSE 'Absent'
          END AS status,

          MIN(da.punch_in) AS punch_in,
          MAX(da.punch_out) AS punch_out

        FROM public.tbl_daily_attendance da

        WHERE da.attendance_date BETWEEN $1 AND $2

        GROUP BY
          da.employee_id,
          da.attendance_date
      )
    `;

    // --------------------------------------------------
    // 7. Summary
    // --------------------------------------------------
    const summaryQuery = `
      ${attendanceCTE}

      SELECT
        COUNT(*) FILTER (
          WHERE a.status = 'Present'
        ) AS present_days,

        COUNT(*) FILTER (
          WHERE a.status = 'Late'
        ) AS late_days,

        COUNT(*) FILTER (
          WHERE a.status = 'Absent'
        ) AS absent_days,

        COALESCE(
          SUM(
            CASE
              WHEN a.punch_in IS NOT NULL
               AND a.punch_out IS NOT NULL
              THEN EXTRACT(
                EPOCH FROM (a.punch_out - a.punch_in)
              ) / 3600.0
              ELSE 0
            END
          ),
          0
        ) AS total_hours

      FROM daily_attendance a

      JOIN public.tbl_employee e
        ON e.employee_id = a.employee_id

      LEFT JOIN public.tbl_department d
        ON d.department_id = e.department_id

      WHERE ${employeeWhere}
    `;

    const summaryResult = await pool.query(
      summaryQuery,
      params
    );

    const summary = summaryResult.rows[0];

    const presentDays = parseInt(
      summary.present_days || 0, 10
    );

    const lateDays = parseInt(
      summary.late_days || 0, 10
    );

    const absentDays = parseInt(
      summary.absent_days || 0, 10
    );

    const totalHours = parseFloat(
      summary.total_hours || 0
    );

    // --------------------------------------------------
    // 8. Employee-wise attendance
    // --------------------------------------------------
    const tableQuery = `
      ${attendanceCTE}

      SELECT
        e.employee_id,
        e.employee_name,
        d.department_name,

        COUNT(a.attendance_date) FILTER (
          WHERE a.status = 'Present'
        ) AS present,

        COUNT(a.attendance_date) FILTER (
          WHERE a.status = 'Late'
        ) AS late,

        COUNT(a.attendance_date) FILTER (
          WHERE a.status = 'Absent'
        ) AS absent,

        COALESCE(
          SUM(
            CASE
              WHEN a.punch_in IS NOT NULL
               AND a.punch_out IS NOT NULL
              THEN EXTRACT(
                EPOCH FROM (a.punch_out - a.punch_in)
              ) / 3600.0
              ELSE 0
            END
          ),
          0
        ) AS hours

      FROM public.tbl_employee e

      LEFT JOIN public.tbl_department d
        ON d.department_id = e.department_id

      LEFT JOIN daily_attendance a
        ON a.employee_id = e.employee_id

      WHERE ${employeeWhere}

      GROUP BY
        e.employee_id,
        e.employee_name,
        d.department_name

      ORDER BY e.employee_name ASC
    `;

    const tableResult = await pool.query(
      tableQuery,
      params
    );

    const employees = tableResult.rows.map((row) => {

      const initials = (row.employee_name || "")
        .split(" ")
        .filter(Boolean)
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);

      return {
        employeeId: row.employee_id,
        employeeName: row.employee_name,
        initials,
        department: row.department_name,

        present: parseInt(row.present || 0, 10),
        late: parseInt(row.late || 0, 10),
        absent: parseInt(row.absent || 0, 10),

        hours: parseFloat(row.hours || 0).toFixed(1)
      };
    });

    // --------------------------------------------------
    // 9. Response
    // --------------------------------------------------
    return res.status(200).json({
      statusCode: 200,
      success: true,

      data: {
        filters: {
          from_date: startDate,
          to_date: endDate,
          effectiveEndDate,

          employee_id: role === "CollegeAdmin"
            ? null
            : employee_id || null,

          search: search || null,
          college: collegeName
        },

        summary: {
          present: presentDays,
          absent: absentDays,
          late: lateDays,
          totalWorkingHours: totalHours.toFixed(1)
        },

        employees
      }
    });

  } catch (error) {
    console.error("Attendance Report Error:", error);

    return res.status(500).json({
      statusCode: 500,
      success: false,
      message: "Internal server error"
    });
  }
};


exports.getAttendanceTable = async (req, res) => {
  try {
    const {
      search,
      status,
      from_date,
      to_date,
      employee_id
    } = req.query;

    // Default date filters
    const today = new Date().toISOString().split("T")[0];

    const startDate = from_date || today;
    const endDate = to_date || today;

    const role = req.user?.role;
    const loggedInEmployeeId = req.user?.employee_id;

    // Base filters
    const filters = [
      `e.status = 'Active'`,
      `a.attendance_date BETWEEN $1 AND $2`
    ];

    const params = [startDate, endDate];
    let idx = 3;

    // CollegeAdmin restriction
    if (role === "CollegeAdmin") {

      const collegeResult = await pool.query(
        `SELECT d.college_name
         FROM public.tbl_employee e
         JOIN public.tbl_department d
           ON d.department_id = e.department_id
         WHERE e.employee_id = $1
           AND e.role = 'CollegeAdmin'`,
        [loggedInEmployeeId]
      );

      if (collegeResult.rows.length === 0) {
        return res.status(403).json({
          statusCode: 403,
          success: false,
          message: "College information not found"
        });
      }

      const collegeName = collegeResult.rows[0].college_name;

      // Restrict to the CollegeAdmin's college
      filters.push(`d.college_name = $${idx}`);
      params.push(collegeName);
      idx++;

      // Only Intern and Employee accounts
      filters.push(`e.role IN ('Intern', 'Employee')`);
    }

    // Employee ID filter (applies to all roles)
    if (employee_id) {
      filters.push(`e.employee_id = $${idx}`);
      params.push(employee_id);
      idx++;
    }

    // Employee name search
    if (search) {
      filters.push(`e.employee_name ILIKE $${idx}`);
      params.push(`%${search}%`);
      idx++;
    }

    // Attendance status filter
    if (status) {
      filters.push(`a.status = $${idx}`);
      params.push(status);
      idx++;
    }

    // Main attendance query
    const query = `
      SELECT
        a.attendance_date,
        e.employee_id,
        e.employee_name,
        d.department_name,
        d.college_name,
        a.punch_in,
        a.punch_out,
        a.status,

        CASE
          WHEN a.punch_in IS NOT NULL
           AND a.punch_out IS NOT NULL
          THEN EXTRACT(
            EPOCH FROM (a.punch_out - a.punch_in)
          ) / 3600.0
          ELSE 0
        END AS working_hours

      FROM public.tbl_daily_attendance a

      JOIN public.tbl_employee e
        ON e.employee_id = a.employee_id

      LEFT JOIN public.tbl_department d
        ON d.department_id = e.department_id

      WHERE ${filters.join(" AND ")}

      ORDER BY
        a.attendance_date DESC,
        e.employee_name ASC
    `;

    const result = await pool.query(query, params);

    // Format response
    const rows = result.rows.map((row) => {

      const initials = (row.employee_name || "")
        .split(" ")
        .filter(Boolean)
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);

      const hours = parseFloat(row.working_hours) || 0;

      const h = Math.floor(hours);
      const m = Math.round((hours - h) * 60);

      return {
        date: row.attendance_date,
        employeeId: row.employee_id,
        employeeName: row.employee_name,
        initials,
        department: row.department_name,
        college: row.college_name,
        punchIn: row.punch_in,
        punchOut: row.punch_out,
        workingHours: `${h}h ${String(m).padStart(2, "0")}m`,
        status: row.status
      };
    });

    return res.status(200).json({
      statusCode: 200,
      success: true,

      filters: {
        startDate,
        endDate,
        search: search || null,
        status: status || null,
        employee_id: employee_id || null
      },

      data: rows
    });

  } catch (error) {

    console.error("Attendance Table Error:", error);

    return res.status(500).json({
      statusCode: 500,
      success: false,
      message: "Internal server error"
    });
  }
};


exports.getCollegeAttendanceReport = async (req, res) => {
  try {
    const madamId = req.user.employee_id;

    if (!madamId) {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token'
      });
    }

    // 1. Get Placement Madam's department
    const madamResult = await pool.query(
      `SELECT employee_id, employee_name, department_id
       FROM tbl_employee
       WHERE employee_id = $1`,
      [madamId]
    );

    if (!madamResult.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Placement Madam not found'
      });
    }

    const departmentId = madamResult.rows[0].department_id;

    if (!departmentId) {
      return res.status(400).json({
        success: false,
        message: 'Department not assigned'
      });
    }

    // 2. Today's attendance
    const todayResult = await pool.query(
      `SELECT
            e.employee_id,
            e.employee_name,
            e.emp_code,
            e.designation,
            da.status AS attendance_status,
            da.punch_in,
            da.punch_out,
            COALESCE(da.is_late, false) AS is_late,
            CURRENT_DATE AS attendance_date

        FROM tbl_employee e

        INNER JOIN LATERAL (
            SELECT
                CASE
                  WHEN BOOL_OR(status = 'Late') THEN 'Late'
                  WHEN BOOL_OR(status = 'Present') THEN 'Present'
                  ELSE 'Absent'
                END AS status,
                MIN(punch_in) AS punch_in,
                MAX(punch_out) AS punch_out,
                BOOL_OR(is_late) AS is_late

            FROM tbl_daily_attendance
            WHERE employee_id = e.employee_id
              AND attendance_date = CURRENT_DATE
            HAVING COUNT(*) > 0
        ) da ON true

        WHERE e.department_id = $1
          AND LOWER(e.role) = 'intern'

        ORDER BY e.employee_name
        LIMIT 10
        `,
      [departmentId]
    );

    // 3. Total working duration from joining date
    const durationResult = await pool.query(
      `SELECT
          e.employee_id,
          e.employee_name,
          e.emp_code,
          e.joining_date,
          e.designation,

          COALESCE(
            SUM(
              EXTRACT(EPOCH FROM (da.punch_out - da.punch_in))
            ) FILTER (
              WHERE da.punch_in IS NOT NULL
                AND da.punch_out IS NOT NULL
            ), 0
          ) AS total_seconds

       FROM tbl_employee e

       LEFT JOIN tbl_daily_attendance da
         ON da.employee_id = e.employee_id
         AND da.attendance_date <= CURRENT_DATE
         AND (
           e.joining_date IS NULL
           OR da.attendance_date >= e.joining_date
         )

       WHERE e.department_id = $1
         AND LOWER(e.role) = 'intern'

       GROUP BY
          e.employee_id,
          e.employee_name,
          e.emp_code,
          e.joining_date

       ORDER BY e.employee_name`,
      [departmentId]
    );

    // 4. Format duration as HH:MM:SS
    const formatDuration = (seconds) => {
      seconds = Math.floor(Number(seconds || 0));

      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      const secs = seconds % 60;

      return [
        String(hours).padStart(2, '0'),
        String(minutes).padStart(2, '0'),
        String(secs).padStart(2, '0')
      ].join(':');
    };

    const totalDuration = durationResult.rows.map(row => ({
      employee_id: row.employee_id,
      employee_name: row.employee_name,
      designation: row.designation,
      emp_code: row.emp_code,
      joining_date: row.joining_date,
      total_duration: formatDuration(row.total_seconds)
    }));

    return res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Intern attendance fetched successfully',

      today_attendance: todayResult.rows,

      total_duration: totalDuration
    });

  } catch (error) {
    console.error('Intern attendance error:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to fetch intern attendance'
    });
  }
};


