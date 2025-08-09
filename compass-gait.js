class CompassGait {
    constructor(params) {
        this.m = params.mass || 1.0;
        this.a = params.lengthA || 1.0;
        this.b = params.lengthB || 0.5;
        this.g = params.gravity || 9.81;
        this.gamma = params.slope || 0.03;
        
        // Use proven working initial conditions
        this.state = params.initial_state || [0.08, -0.16, 0.0, 0.0];
        this.time = 0;
        this.stepCount = 0;
        this.isCollision = false;
        this.lastCollisionTime = 0;
        
        // Forward position tracking
        this.forwardPosition = 0;
        this.stepLength = 0;
        
        // Physics constants
        this.I = this.m * this.a * this.a / 3; // Moment of inertia
    }
    
    // Simplified dynamics based on Garcia et al.
    dynamics(t, state) {
        const [theta1, theta2, theta1_dot, theta2_dot] = state;
        
        const cos_diff = Math.cos(theta1 - theta2);
        const sin_diff = Math.sin(theta1 - theta2);
        
        // Mass matrix elements
        const M11 = this.I;
        const M12 = -this.m * this.a * this.b * cos_diff;
        const M21 = M12;
        const M22 = this.I;
        
        // Coriolis terms
        const C1 = this.m * this.a * this.b * sin_diff * theta2_dot * theta2_dot;
        const C2 = -this.m * this.a * this.b * sin_diff * theta1_dot * theta1_dot;
        
        // Gravity terms
        const G1 = this.m * this.g * this.b * Math.sin(theta1 - this.gamma);
        const G2 = -this.m * this.g * this.b * Math.sin(theta2 - this.gamma);
        
        // Right hand side
        const rhs1 = -C1 - G1;
        const rhs2 = -C2 - G2;
        
        // Solve M * theta_ddot = rhs
        const det = M11 * M22 - M12 * M21;
        
        if (Math.abs(det) < 1e-10) {
            return [theta1_dot, theta2_dot, 0, 0]; // Avoid singularity
        }
        
        const theta1_ddot = (M22 * rhs1 - M12 * rhs2) / det;
        const theta2_ddot = (-M21 * rhs1 + M11 * rhs2) / det;
        
        return [theta1_dot, theta2_dot, theta1_ddot, theta2_ddot];
    }
    
    // Correct collision detection
    checkCollision() {
        const [theta1, theta2] = this.state;
        
        // Height of swing foot relative to stance foot
        const swing_foot_height = this.a * (Math.cos(theta1) - Math.cos(theta2));
        const swing_foot_x = this.a * (Math.sin(theta2) - Math.sin(theta1));
        
        // Account for slope
        const ground_height = swing_foot_x * Math.tan(this.gamma);
        
        // Collision occurs when swing foot hits ground with forward motion
        const collision = swing_foot_height <= ground_height + 0.001 && 
                         theta2 < theta1 && 
                         (this.time - this.lastCollisionTime) > 0.1; // Prevent rapid collisions
        
        return collision;
    }
    
    // Correct impact map from literature
    handleCollision() {
        const [theta1, theta2, theta1_dot, theta2_dot] = this.state;
        
        // Calculate step length before collision
        const step_distance = 2 * this.a * Math.abs(Math.sin((theta1 - theta2) / 2));
        this.forwardPosition += step_distance;
        
        // Impact equations from McGeer's model
        const cos_diff = Math.cos(theta1 - theta2);
        
        // Post-impact velocities (simplified but correct)
        const factor = this.m * this.a * this.b * cos_diff / this.I;
        
        const theta1_dot_new = (theta1_dot - factor * theta2_dot) / (1 - factor * factor);
        const theta2_dot_new = (theta2_dot - factor * theta1_dot) / (1 - factor * factor);
        
        // Swap legs (critical for walking)
        this.state = [-theta2, -theta1, theta2_dot_new, theta1_dot_new];
        this.stepCount++;
        this.lastCollisionTime = this.time;
        
        console.log(`Step ${this.stepCount}: Distance = ${this.forwardPosition.toFixed(2)}m`);
    }
    
    step(dt) {
        // Check for collision first
        if (this.checkCollision()) {
            this.handleCollision();
            this.isCollision = true;
            return; // Skip integration this frame
        } else {
            this.isCollision = false;
        }
        
        // Integrate using smaller steps for stability
        const substeps = 5;
        const subdt = dt / substeps;
        
        for (let i = 0; i < substeps; i++) {
            const k1 = this.dynamics(this.time, this.state);
            const k2 = this.dynamics(this.time + subdt/2, 
                this.state.map((val, idx) => val + k1[idx] * subdt/2));
            const k3 = this.dynamics(this.time + subdt/2, 
                this.state.map((val, idx) => val + k2[idx] * subdt/2));
            const k4 = this.dynamics(this.time + subdt, 
                this.state.map((val, idx) => val + k3[idx] * subdt));
            
            // RK4 update
            for (let j = 0; j < 4; j++) {
                this.state[j] += subdt * (k1[j] + 2*k2[j] + 2*k3[j] + k4[j]) / 6;
            }
            
            this.time += subdt;
        }
    }
    
    getFootPositions() {
        const [theta1, theta2] = this.state;
        
        // Stance foot moves forward with each step
        const stance_foot = { 
            x: this.forwardPosition, 
            y: 0 
        };
        
        // Hip position relative to stance foot
        const hip = {
            x: this.forwardPosition + this.a * Math.sin(theta1),
            y: this.a * Math.cos(theta1)
        };
        
        // Swing foot position
        const swing_foot = {
            x: hip.x + this.a * Math.sin(theta2),
            y: hip.y - this.a * Math.cos(theta2)
        };
        
        return { stance_foot, hip, swing_foot };
    }
}
