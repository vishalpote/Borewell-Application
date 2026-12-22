/**
 * Formats a positive integer sequence number into an uppercase 4+ char code
 * starting with 'X' and zero-padded to at least 3 digits: X001, X002, ...
 */
function formatUserCode(sequenceNumber) {
  const num = Number(sequenceNumber);
  if (!Number.isInteger(num) || num < 1) {
    throw new Error("User code sequence number must be a positive integer.");
  }
  return `X${String(num).padStart(3, "0")}`;
}

function isValidUserCode(value) {
  return /^X\d{3,}$/i.test(String(value || "").trim());
}

/**
 * Allocates the next strictly increasing sequential user code (X001, X002, ...)
 * inside an active transaction using a PostgreSQL sequence plus table verification.
 */
async function allocateNextUserCode({ sequelize, User, transaction }) {
  const [seqRows] = await sequelize.query(
    "SELECT nextval('user_code_seq')::integer AS next_num",
    { transaction },
  );
  const [maxRows] = await sequelize.query(
    "SELECT COALESCE(MAX(SUBSTRING(user_code FROM 2)::integer), 0) AS max_num FROM users WHERE user_code ~ '^X[0-9]+$'",
    { transaction },
  );

  const seqNum = Number(seqRows?.[0]?.next_num || 1);
  const maxExisting = Number(maxRows?.[0]?.max_num || 0);
  let candidateNum = Math.max(seqNum, maxExisting + 1);
  let candidate = formatUserCode(candidateNum);

  while (
    await User.findOne({
      attributes: ["id"],
      where: sequelize.where(
        sequelize.fn("LOWER", sequelize.col("user_code")),
        candidate.toLowerCase(),
      ),
      transaction,
      raw: true,
    })
  ) {
    candidateNum += 1;
    candidate = formatUserCode(candidateNum);
  }

  if (candidateNum > seqNum) {
    await sequelize.query("SELECT setval('user_code_seq', :num, true)", {
      replacements: { num: candidateNum },
      transaction,
    });
  }

  return candidate;
}

module.exports = {
  formatUserCode,
  isValidUserCode,
  allocateNextUserCode,
};
