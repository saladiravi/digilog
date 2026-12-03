
const pool = require("../config/db");
const bcrypt = require("bcrypt");

const createCollegePlacement = async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      employee_name,
      email,
      password,
      mobile_number,
      college_name
    } = req.body || {};

    if (!employee_name || !email || !password || !college_name) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: "Please provide all required fields"
      });
    }

    await client.query("BEGIN");

    // Check duplicate email
    const existing = await client.query(
      `SELECT employee_id FROM public.tbl_employee
       WHERE LOWER(email) = LOWER($1)`,
      [email]
    );

    if (existing.rows.length > 0) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        statusCode: 409,
        message: "Email already exists"
      });
    }

    // Insert college name into department table
    const college = await client.query(
      `INSERT INTO public.tbl_department (college_name)
       VALUES ($1)
       RETURNING department_id`,
      [college_name]
    );

    const department_id = college.rows[0].department_id;

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Insert placement madam into employee table
    const result = await client.query(
      `INSERT INTO public.tbl_employee
       (
         employee_name,
         email,
         password,
         mobile_number,
         department_id,
         designation,
         role,
         status,
         enrolled
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING employee_id, employee_name, email, department_id, role`,
      [
        employee_name,
        email,
        hashedPassword,
        mobile_number || null,
        department_id,
        "Placement Officer",
        "CollegeAdmin",
        "Active",
        false
      ]
    );

    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      statusCode: 201,
      message: "College placement officer created successfully",
      data: {
        ...result.rows[0],
        college_name
      }
    });

  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Create College Placement Error:", error);

    return res.status(500).json({
      success: false,
      statusCode: 500,
      message: "Internal server error"
    });

  } finally {
    client.release();
  }
};



module.exports = {
  createCollegePlacement
};
