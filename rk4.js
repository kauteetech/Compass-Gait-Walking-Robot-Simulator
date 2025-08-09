class RungeKutta4 {
    static solve(f, y0, t0, tf, h) {
        const n = Math.floor((tf - t0) / h);
        const result = [];
        let t = t0;
        let y = Array.isArray(y0) ? [...y0] : [y0];
        
        result.push({ t: t, y: [...y] });
        
        for (let i = 0; i < n; i++) {
            const k1 = f(t, y);
            const k2 = f(t + h/2, this.addArrays(y, this.multiplyArray(k1, h/2)));
            const k3 = f(t + h/2, this.addArrays(y, this.multiplyArray(k2, h/2)));
            const k4 = f(t + h, this.addArrays(y, this.multiplyArray(k3, h)));
            
            const dy = this.multiplyArray(
                this.addArrays(
                    this.addArrays(k1, this.multiplyArray(k2, 2)),
                    this.addArrays(this.multiplyArray(k3, 2), k4)
                ), h/6
            );
            
            y = this.addArrays(y, dy);
            t += h;
            
            result.push({ t: t, y: [...y] });
        }
        
        return result;
    }
    
    static addArrays(a, b) {
        return a.map((val, i) => val + b[i]);
    }
    
    static multiplyArray(arr, scalar) {
        return arr.map(val => val * scalar);
    }
}
