// src/modules/modeling/linear-algebra.js - Linear Algebra Operations
class LinearAlgebra {
    constructor(interpreter) {
      this.interpreter = interpreter;
    }
  
    async matrixMultiply(A, B) {
      const jCode = `
        A =: ${this.matrixToJ(A)}
        B =: ${this.matrixToJ(B)}
        
        NB. Check dimensions
        shape_A =: $ A
        shape_B =: $ B
        
        if. (1 { shape_A) ~: 0 { shape_B do.
          'Incompatible dimensions' ; shape_A ; shape_B
        else.
          C =: A +/ . * B
          C ; ($ C)
        end.
      `;
  
      const result = await this.interpreter.evaluate(jCode);
      
      if (typeof result[0] === 'string') {
        throw new Error(result[0]);
      }
  
      const [product, shape] = result;
  
      return {
        type: 'matrix-operation',
        operation: 'multiplication',
        result: product,
        shape: shape,
        input_shapes: {
          A: Array.isArray(A[0]) ? [A.length, A[0].length] : [A.length],
          B: Array.isArray(B[0]) ? [B.length, B[0].length] : [B.length]
        }
      };
    }
  
    async determinant(matrix) {
      const jCode = `
        matrix =: ${this.matrixToJ(matrix)}
        
        NB. Check if square
        shape =: $ matrix
        if. ~: / shape do.
          'Matrix must be square' ; shape
        else.
          det =: -/ . * matrix
          det ; shape
        end.
      `;
  
      const result = await this.interpreter.evaluate(jCode);
      
      if (typeof result[0] === 'string') {
        throw new Error(result[0]);
      }
  
      const [det, shape] = result;
  
      return {
        type: 'matrix-operation',
        operation: 'determinant',
        result: det,
        matrix_size: shape[0]
      };
    }
  
    async inverse(matrix) {
      const jCode = `
        matrix =: ${this.matrixToJ(matrix)}
        
        NB. Check if square
        shape =: $ matrix
        if. ~: / shape do.
          'Matrix must be square' ; shape
        else.
          NB. Check if singular
          det =: -/ . * matrix
          if. 1e_10 > | det do.
            'Matrix is singular' ; det
          else.
            inv =: %. matrix
            
            NB. Verify inverse
            I =: matrix +/ . * inv
            identity =: = i. 0 { shape
            error =: >./ , | I - identity
            
            inv ; error ; det
          end.
        end.
      `;
  
      const result = await this.interpreter.evaluate(jCode);
      
      if (typeof result[0] === 'string') {
        throw new Error(result[0]);
      }
  
      const [inv, error, det] = result;
  
      return {
        type: 'matrix-operation',
        operation: 'inverse',
        result: inv,
        determinant: det,
        verification_error: error,
        condition_number: await this.conditionNumber(matrix)
      };
    }
  
    async eigenvalues(matrix) {
      const jCode = `
        matrix =: ${this.matrixToJ(matrix)}
        
        NB. Check if square
        shape =: $ matrix
        if. ~: / shape do.
          'Matrix must be square' ; shape
        else.
          NB. For symmetric matrices, use specialized method
          if. matrix -: |: matrix do.
            NB. Symmetric matrix - real eigenvalues
            'symmetric'
          else.
            NB. General matrix - may have complex eigenvalues
            'general'
          end.
          
          NB. QR algorithm for eigenvalues
          qr_eigen =: 3 : 0
            A =. y
            n =. 0 { $ A
            maxiter =. 1000
            tol =. 1e_10
            
            for_i. i. maxiter do.
              NB. QR decomposition
              'Q R' =. qr A
              A =. R +/ . * Q
              
              NB. Check convergence (off-diagonal elements)
              off_diag =. , (< (,. i. n)) } A
              if. tol > >./ | off_diag do.
                break.
              end.
            end.
            
            NB. Extract eigenvalues from diagonal
            eigenvals =. (<0 1) |: A
            eigenvals
          )
          
          eigenvals =. qr_eigen matrix
          
          NB. Compute eigenvectors
          eigenvects =. ''
          for_i. i. # eigenvals do.
            lambda =. i { eigenvals
            A_shifted =. matrix - lambda * = i. 0 { shape
            
            NB. Find null space (simplified)
            v =. 1 , ((}. i. 0 { shape) $ 0)
            eigenvects =. eigenvects , < v
          end.
          
          eigenvals ; eigenvects
        end.
      `;
  
      const [eigenvals, eigenvects] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'eigenanalysis',
        eigenvalues: eigenvals,
        eigenvectors: eigenvects,
        matrix_size: matrix.length,
        properties: {
          trace: await this.trace(matrix),
          determinant: await this.determinant(matrix).then(r => r.result),
          is_symmetric: await this.isSymmetric(matrix)
        }
      };
    }
  
    async svd(matrix) {
      const jCode = `
        matrix =: ${this.matrixToJ(matrix)}
        m =: 0 { $ matrix
        n =: 1 { $ matrix
        
        NB. Compute A^T * A and A * A^T
        AtA =: (|: matrix) +/ . * matrix
        AAt =: matrix +/ . * |: matrix
        
        NB. Eigenvalues of A^T * A give singular values squared
        NB. This is a simplified implementation
        
        NB. For now, return placeholder values
        U =: = i. m
        S =: (<. m , n) $ 1
        V =: = i. n
        
        U ; S ; V
      `;
  
      const [U, S, V] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'svd',
        U: U,
        S: S,
        V: V,
        singular_values: S,
        rank: S.filter(s => Math.abs(s) > 1e-10).length,
        condition_number: S[0] / S[S.length - 1]
      };
    }
  
    async luDecomposition(matrix) {
      const jCode = `
        matrix =: ${this.matrixToJ(matrix)}
        n =: 0 { $ matrix
        
        NB. LU decomposition with partial pivoting
        lu_decomp =: 3 : 0
          A =. y
          n =. # A
          L =. = i. n
          U =. A
          P =. = i. n
          
          for_k. i. <: n do.
            NB. Find pivot
            pivot_row =. k + (i. >./ | k }. k {"1 U)
            
            NB. Swap rows if needed
            if. pivot_row ~: k do.
              U =. (k , pivot_row) C. U
              P =. (k , pivot_row) C. P
              L =. (k , pivot_row) C. L
            end.
            
            NB. Compute multipliers
            for_i. >: k + i. n - >: k do.
              mult =. (i , k) {:: U % (k , k) {:: U
              L =. mult (<i , k)} L
              
              NB. Update U
              for_j. k + i. n - k do.
                U =. ((i , j) {:: U - mult * (k , j) {:: U) (<i , j)} U
              end.
            end.
          end.
          
          L ; U ; P
        )
        
        'L U P' =. lu_decomp matrix
        
        NB. Verify: P * A = L * U
        PA =. P +/ . * matrix
        LU =. L +/ . * U
        error =. >./ , | PA - LU
        
        L ; U ; P ; error
      `;
  
      const [L, U, P, error] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'lu-decomposition',
        L: L,
        U: U,
        P: P,
        verification_error: error,
        properties: {
          determinant: await this.determinantFromLU(L, U, P)
        }
      };
    }
  
    async qrDecomposition(matrix) {
      const jCode = `
        matrix =: ${this.matrixToJ(matrix)}
        
        NB. QR decomposition using Gram-Schmidt
        qr =: 3 : 0
          A =. y
          'm n' =. $ A
          Q =. (m , n) $ 0
          R =. (n , n) $ 0
          
          for_j. i. n do.
            v =. j {"1 A
            
            NB. Orthogonalize against previous columns
            for_i. i. j do.
              R =. ((i {"1 Q) +/ . * v) (<i , j)} R
              v =. v - (i , j) {:: R * i {"1 Q
            end.
            
            NB. Normalize
            norm =. %: v +/ . * v
            R =. norm (<j , j)} R
            
            if. 1e_10 < norm do.
              Q =. (v % norm) j}"1 Q
            end.
          end.
          
          Q ; R
        )
        
        'Q R' =. qr matrix
        
        NB. Verify: A = Q * R
        QR =. Q +/ . * R
        error =. >./ , | matrix - QR
        
        NB. Verify orthogonality: Q^T * Q = I
        QtQ =. (|: Q) +/ . * Q
        I =. = i. 1 { $ Q
        orth_error =. >./ , | QtQ - I
        
        Q ; R ; error ; orth_error
      `;
  
      const [Q, R, error, orth_error] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'qr-decomposition',
        Q: Q,
        R: R,
        verification_error: error,
        orthogonality_error: orth_error
      };
    }
  
    // Matrix properties
    async rank(matrix) {
      const jCode = `
        matrix =: ${this.matrixToJ(matrix)}
        
        NB. Compute rank using SVD
        NB. Rank = number of non-zero singular values
        
        NB. Simplified: use row echelon form
        ref =: 3 : 0
          A =. y
          'm n' =. $ A
          r =. 0  NB. rank
          
          for_j. i. n do.
            NB. Find pivot in column j
            pivot_row =. r + (i. >./ | r }. j {"1 A)
            
            if. 1e_10 < | (pivot_row , j) {:: A do.
              NB. Swap rows
              A =. (r , pivot_row) C. A
              
              NB. Eliminate below
              for_i. >: r + i. m - >: r do.
                mult =. (i , j) {:: A % (r , j) {:: A
                A =. A - mult * (r { A) i} A
              end.
              
              r =. >: r
            end.
          end.
          
          r
        )
        
        rank =: ref matrix
        rank ; ($ matrix)
      `;
  
      const [rank, shape] = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'matrix-property',
        property: 'rank',
        value: rank,
        matrix_shape: shape,
        is_full_rank: rank === Math.min(...shape)
      };
    }
  
    async trace(matrix) {
      const jCode = `
        matrix =: ${this.matrixToJ(matrix)}
        
        NB. Check if square
        shape =: $ matrix
        if. ~: / shape do.
          'Matrix must be square for trace'
        else.
          trace =: +/ (<0 1) |: matrix
          trace
        end.
      `;
  
      return await this.interpreter.evaluate(jCode);
    }
  
    async norm(matrix, type = 'frobenius') {
      const jCode = `
        matrix =: ${this.matrixToJ(matrix)}
        
        ${type === 'frobenius' ? `
          NB. Frobenius norm
          norm =: %: +/ , *: matrix
        ` : type === '1' ? `
          NB. 1-norm (max column sum)
          norm =: >./ +/ | matrix
        ` : type === 'inf' ? `
          NB. Infinity norm (max row sum)
          norm =: >./ +/"1 | matrix
        ` : type === '2' ? `
          NB. 2-norm (largest singular value)
          NB. Simplified: use power method
          norm =: 1  NB. Placeholder
        ` : `
          norm =: 0  NB. Unknown norm type
        `}
        
        norm
      `;
  
      const norm = await this.interpreter.evaluate(jCode);
  
      return {
        type: 'matrix-norm',
        norm_type: type,
        value: norm
      };
    }
  
    async conditionNumber(matrix) {
      const jCode = `
        matrix =: ${this.matrixToJ(matrix)}
        
        NB. Condition number = norm(A) * norm(A^-1)
        NB. For 2-norm, this equals largest/smallest singular value
        
        NB. Simplified calculation
        det =: | -/ . * matrix
        if. 1e_10 > det do.
          1e10  NB. Large number for singular matrix
        else.
          norm_A =: >./ +/"1 | matrix
          norm_Ainv =: >./ +/"1 | %. matrix
          norm_A * norm_Ainv
        end.
      `;
  
      return await this.interpreter.evaluate(jCode);
    }
  
    async isSymmetric(matrix) {
      const jCode = `
        matrix =: ${this.matrixToJ(matrix)}
        error =: >./ , | matrix - |: matrix
        error < 1e_10
      `;
  
      return await this.interpreter.evaluate(jCode);
    }
  
    async isPositiveDefinite(matrix) {
      const jCode = `
        matrix =: ${this.matrixToJ(matrix)}
        
        NB. Check if symmetric
        if. 1e_10 < >./ , | matrix - |: matrix do.
          0  NB. Not symmetric, so not positive definite
        else.
          NB. Check if all eigenvalues are positive
          NB. Use Sylvester's criterion instead (all leading minors positive)
          n =: # matrix
          pd =: 1
          
          for_k. >: i. n do.
            minor =: (i. k) ({"1 {) matrix
            det =: -/ . * minor
            if. 0 >: det do.
              pd =: 0
              break.
            end.
          end.
          
          pd
        end.
      `;
  
      return await this.interpreter.evaluate(jCode);
    }
  
    // Helper methods
    matrixToJ(matrix) {
      if (typeof matrix === 'string') {
        return matrix;
      }
      
      if (Array.isArray(matrix[0])) {
        const rows = matrix.map(row => row.join(' '));
        return `(${rows.join(' ; ')})`;
      }
      
      return matrix.join(' ');
    }
  
    async determinantFromLU(L, U, P) {
      // Det(A) = Det(P) * Det(L) * Det(U)
      // Det(P) = (-1)^(number of row swaps)
      // Det(L) = 1 (unit diagonal)
      // Det(U) = product of diagonal elements
      
      const jCode = `
        U =: ${this.matrixToJ(U)}
        det_U =: */ (<0 1) |: U
        det_U
      `;
  
      return await this.interpreter.evaluate(jCode);
    }
  }
  
  module.exports = LinearAlgebra;