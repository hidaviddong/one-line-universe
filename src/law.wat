(module
 (memory (export "m") 4)
 ;; sin with reduction by pi and an odd degree-21 polynomial, no host math calls
 (func $s (param $x f64) (result f64) (local $n f64) (local $t f64)
  (local.set $n (f64.nearest (f64.div (local.get $x) (f64.const 3.141592653589793))))
  (local.set $x (f64.sub (f64.sub (local.get $x) (f64.mul (local.get $n) (f64.const 3.141592653589793))) (f64.mul (local.get $n) (f64.const 1.2246467991473532e-16))))
  (local.set $t (f64.mul (local.get $x) (local.get $x)))
  (f64.mul (select (f64.neg (local.get $x)) (local.get $x) (i32.and (i32.trunc_sat_f64_s (local.get $n)) (i32.const 1)))
    (f64.sub (f64.const 1) (f64.mul (f64.mul (local.get $t) (f64.const 0.16666666666666666)) (f64.sub (f64.const 1) (f64.mul (f64.mul (local.get $t) (f64.const 0.05)) (f64.sub (f64.const 1) (f64.mul (f64.mul (local.get $t) (f64.const 0.023809523809523808)) (f64.sub (f64.const 1) (f64.mul (f64.mul (local.get $t) (f64.const 0.013888888888888888)) (f64.sub (f64.const 1) (f64.mul (f64.mul (local.get $t) (f64.const 0.00909090909090909)) (f64.sub (f64.const 1) (f64.mul (f64.mul (local.get $t) (f64.const 0.00641025641025641)) (f64.sub (f64.const 1) (f64.mul (f64.mul (local.get $t) (f64.const 0.004761904761904762)) (f64.sub (f64.const 1) (f64.mul (f64.mul (local.get $t) (f64.const 0.003676470588235294)) (f64.sub (f64.const 1) (f64.mul (f64.mul (local.get $t) (f64.const 0.0029239766081871343)) (f64.sub (f64.const 1) (f64.mul (f64.mul (local.get $t) (f64.const 0.002380952380952381)) (f64.const 1)))))))))))))))))))))))
 ;; 2,562 samples. double arrays p, q, F(q), Laplacian numerator, area. Then 7,680 edges.
 (func (export "u") (local $i i32) (local $a i32) (local $b i32) (local $x f64)
  (memory.fill (i32.const 61488) (i32.const 0) (i32.const 20496))
  (loop $F
   (local.set $x (f64.load offset=20496 (local.get $i)))
   (f64.store offset=40992 (local.get $i)
    (f64.add (local.get $x) (f64.mul (f64.const 0.2) (f64.sub (call $s (local.get $x)) (local.get $x)))))
   (br_if $F (i32.lt_u (local.tee $i (i32.add (local.get $i) (i32.const 8))) (i32.const 20496))))
  (local.set $i (i32.const 102480))
  (loop $edge
   (local.set $a (i32.load (local.get $i)))
   (local.set $b (i32.load offset=4 (local.get $i)))
   (local.set $x (f64.mul (f64.load offset=8 (local.get $i))
     (f64.sub (f64.load offset=40992 (local.get $b)) (f64.load offset=40992 (local.get $a)))))
   (f64.store offset=61488 (local.get $a) (f64.add (f64.load offset=61488 (local.get $a)) (local.get $x)))
   (f64.store offset=61488 (local.get $b) (f64.sub (f64.load offset=61488 (local.get $b)) (local.get $x)))
   (br_if $edge (i32.lt_u (local.tee $i (i32.add (local.get $i) (i32.const 16))) (i32.const 225360))))
  (local.set $i (i32.const 0))
  (loop $evolve
   (local.set $x (f64.load offset=20496 (local.get $i)))
   (f64.store offset=20496 (local.get $i)
    (f64.add (f64.sub (f64.add (local.get $x) (local.get $x)) (f64.load (local.get $i)))
     (f64.mul (f64.const 0.0016)
      (f64.sub
       (f64.mul (f64.add (f64.const 1)
        (f64.mul (f64.const 0.2) (f64.sub (call $s (f64.add (local.get $x) (f64.const 1.5707963267948966))) (f64.const 1))))
        (f64.div (f64.load offset=61488 (local.get $i)) (f64.load offset=81984 (local.get $i))))
       (f64.mul (f64.const 0.5) (call $s (f64.add (local.get $x) (local.get $x))))))))
   (f64.store (local.get $i) (local.get $x))
   (br_if $evolve (i32.lt_u (local.tee $i (i32.add (local.get $i) (i32.const 8))) (i32.const 20496))))))
