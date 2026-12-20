// Rows are schemes, columns are parameter settings. Each cell has equal weight.
type Matrix = readonly (readonly number[])[];

function check(matrix: Matrix) {
  const rows = matrix.length, cols = matrix[0]?.length;
  if (!rows || !cols) throw new RangeError("Empty experiment matrix");
  let min = Infinity, max = -Infinity;
  for (const row of matrix) {
    if (!Array.isArray(row) || row.length !== cols) throw new RangeError("Incomplete experiment matrix");
    for (const value of row) {
      if (!Number.isFinite(value)) throw new RangeError("Unconfirmed experiment value");
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
  }
  return { rows, cols, min, max };
}

function finite(value: number) {
  if (!Number.isFinite(value)) throw new RangeError("Effect exceeds numeric range");
  return value;
}

function range(values: number[]) {
  let min = Infinity, max = -Infinity;
  for (const value of values) {
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  return max - min;
}

// Descriptive two-way decomposition over the tested grid. With one response
// per cell, the non-additive residual cannot be separated from any model noise.
export function summarize(matrix: Matrix) {
  const { rows, cols, min, max } = check(matrix);
  if (max === min) {
    return {
      mean: min, scheme: null, parameter: null, interaction: null,
      schemeRange: 0, parameterRange: 0, residualMax: 0, constant: true,
    };
  }

  // Shift before summing to retain small differences on a common background.
  // A binary scale keeps squared deviations finite even for very small fluxes.
  const origin = Number.isFinite(max - min) ? min : 0;
  const scale = 2 ** Math.min(1023, Math.floor(Math.log2(max - min)));
  const rowMeans = Array<number>(rows).fill(0);
  const colMeans = Array<number>(cols).fill(0);
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const x = (matrix[i][j] - origin) / scale;
      rowMeans[i] += x;
      colMeans[j] += x;
    }
  }
  const center = rowMeans.reduce((a, b) => a + b, 0) / (rows * cols);
  for (let i = 0; i < rows; i++) rowMeans[i] /= cols;
  for (let j = 0; j < cols; j++) colMeans[j] /= rows;

  const schemeSS = cols * rowMeans.reduce((sum, x) => sum + (x - center) ** 2, 0);
  const parameterSS = rows * colMeans.reduce((sum, x) => sum + (x - center) ** 2, 0);
  let interactionSS = 0, residualMax = 0;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const x = (matrix[i][j] - origin) / scale;
      const residual = (x - rowMeans[i]) - (colMeans[j] - center);
      interactionSS += residual ** 2;
      residualMax = Math.max(residualMax, Math.abs(residual));
    }
  }
  const totalSS = schemeSS + parameterSS + interactionSS;
  const crossed = rows > 1 && cols > 1 && totalSS > 0;
  return {
    mean: finite(origin + center * scale),
    scheme: crossed ? schemeSS / totalSS : null,
    parameter: crossed ? parameterSS / totalSS : null,
    interaction: crossed ? interactionSS / totalSS : null,
    schemeRange: finite(range(rowMeans) * scale),
    parameterRange: finite(range(colMeans) * scale),
    residualMax: crossed ? finite(residualMax * scale) : 0,
    constant: false,
  };
}

// A local difference-in-differences contrast uses the first row and column
// as references. The three signed terms add up to the selected cell's change.
export function contrast(matrix: Matrix, row: number, col: number) {
  const { rows, cols } = check(matrix);
  if (!Number.isInteger(row) || row < 0 || row >= rows ||
      !Number.isInteger(col) || col < 0 || col >= cols) {
    throw new RangeError("Experiment cell outside matrix");
  }
  const reference = matrix[0][0], value = matrix[row][col];
  const parameter = finite(matrix[0][col] - reference);
  const scheme = finite(matrix[row][0] - reference);
  const interaction = finite((value - matrix[row][0]) - parameter);
  return { reference, parameter, scheme, interaction, total: finite(value - reference), value };
}
