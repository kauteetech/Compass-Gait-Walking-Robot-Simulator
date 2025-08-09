class CompassGaitApp {
    constructor() {
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d');
        this.graphCanvas = document.getElementById('graph-canvas');
        this.graphCtx = this.graphCanvas.getContext('2d');
        
        this.isRunning = false;
        this.animationId = null;
        
        this.compass = new CompassGait({
            mass: 1.0,
            lengthA: 1.0,
            lengthB: 0.5,
            gravity: 9.81,
            slope: 0.03,
            initial_state: [0.08, -0.16, 0.0, 0.0]
        });
        
        this.angleHistory = [];
        this.timeHistory = [];
        
        this.setupControls();
        this.setupCanvas();
        this.draw();
    }
    
    setupControls() {
        // Parameter controls
        document.getElementById('mass').addEventListener('input', (e) => {
            this.compass.m = parseFloat(e.target.value);
            document.getElementById('mass-value').textContent = e.target.value;
        });
        
        document.getElementById('length-a').addEventListener('input', (e) => {
            this.compass.a = parseFloat(e.target.value);
            document.getElementById('length-a-value').textContent = e.target.value;
        });
        
        document.getElementById('length-b').addEventListener('input', (e) => {
            this.compass.b = parseFloat(e.target.value);
            document.getElementById('length-b-value').textContent = e.target.value;
        });
        
        document.getElementById('gravity').addEventListener('input', (e) => {
            this.compass.g = parseFloat(e.target.value);
            document.getElementById('gravity-value').textContent = e.target.value;
        });
        
        document.getElementById('slope').addEventListener('input', (e) => {
            this.compass.gamma = parseFloat(e.target.value);
            document.getElementById('slope-value').textContent = e.target.value;
        });
        
        // Remove the simulation distance control since it's now fixed
        // Hide the slider but keep it functional for backward compatibility
        const maxDistanceSlider = document.getElementById('max-distance');
        const maxDistanceGroup = maxDistanceSlider.closest('.parameter-group');
        if (maxDistanceGroup) {
            maxDistanceGroup.style.display = 'none';
        }
        
        // Control buttons
        document.getElementById('start-btn').addEventListener('click', () => this.start());
        document.getElementById('pause-btn').addEventListener('click', () => this.pause());
        document.getElementById('reset-btn').addEventListener('click', () => this.reset());
        
        // Preset buttons
        document.getElementById('preset1-btn').addEventListener('click', () => {
            this.loadPreset({
                mass: 1.0, lengthA: 1.0, lengthB: 0.5, gravity: 9.81, slope: 0.03,
                initial_state: [0.08, -0.16, 0.0, 0.0]
            });
        });
        
        document.getElementById('preset2-btn').addEventListener('click', () => {
            this.loadPreset({
                mass: 1.0, lengthA: 1.0, lengthB: 0.5, gravity: 9.81, slope: 0.025,
                initial_state: [0.06, -0.12, 0.02, -0.04]
            });
        });
        
        document.getElementById('preset3-btn').addEventListener('click', () => {
            this.loadPreset({
                mass: 0.8, lengthA: 1.2, lengthB: 0.6, gravity: 9.81, slope: 0.035,
                initial_state: [0.1, -0.2, 0.0, 0.0]
            });
        });
    }
    
    setupCanvas() {
        // Set up coordinate system - robot starts from edge with no gap
        this.scale = 100; // Increased scale for better visibility with 5m distance
        this.centerX = 50; // Minimal gap from left edge
        this.centerY = this.canvas.height * 0.8; // Higher up for downhill slope
        
        // FIXED simulation bounds - always 5 meters
        this.minX = 0; // Start point (meters)
        this.maxX = 5; // Fixed at 5 meters
        this.viewWidth = this.canvas.width / this.scale; // Visible width in meters
        
        console.log(`Fixed simulation distance: ${this.minX}m to ${this.maxX}m`);
    }
    
    start() {
        this.isRunning = true;
        this.animate();
    }
    
    pause() {
        this.isRunning = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
    }
    
    reset() {
        this.pause();
        
        // Use working initial conditions
        const initial_state = [0.08, -0.16, 0.0, 0.0];
        
        this.compass = new CompassGait({
            mass: parseFloat(document.getElementById('mass').value),
            lengthA: parseFloat(document.getElementById('length-a').value),
            lengthB: parseFloat(document.getElementById('length-b').value),
            gravity: parseFloat(document.getElementById('gravity').value),
            slope: parseFloat(document.getElementById('slope').value),
            initial_state: initial_state
        });
        
        // Reset to start position
        this.compass.forwardPosition = this.minX;
        
        this.angleHistory = [];
        this.timeHistory = [];
        this.draw();
    }
    
    loadPreset(preset) {
        this.pause();
        
        // Update UI controls
        document.getElementById('mass').value = preset.mass;
        document.getElementById('mass-value').textContent = preset.mass;
        document.getElementById('length-a').value = preset.lengthA;
        document.getElementById('length-a-value').textContent = preset.lengthA;
        document.getElementById('length-b').value = preset.lengthB;
        document.getElementById('length-b-value').textContent = preset.lengthB;
        document.getElementById('gravity').value = preset.gravity;
        document.getElementById('gravity-value').textContent = preset.gravity;
        document.getElementById('slope').value = preset.slope;
        document.getElementById('slope-value').textContent = preset.slope;
        
        // Create new compass with preset
        this.compass = new CompassGait(preset);
        this.compass.forwardPosition = this.minX;
        
        this.angleHistory = [];
        this.timeHistory = [];
        this.draw();
    }
    
    animate() {
        if (!this.isRunning) return;
        
        // Check if robot reached the finish line BEFORE simulation step
        const positions = this.compass.getFootPositions();
        if (positions.stance_foot.x >= this.maxX) {
            this.pause();
            return;
        }
        
        // Simulate physics step with smaller time step for stability
        this.compass.step(0.008);
        
        // Record data for graphs
        this.angleHistory.push([this.compass.state[0], this.compass.state[1]]);
        this.timeHistory.push(this.compass.time);
        
        // Limit history size
        if (this.angleHistory.length > 800) {
            this.angleHistory.shift();
            this.timeHistory.shift();
        }
        
        this.draw();
        this.drawGraphs();
        
        this.animationId = requestAnimationFrame(() => this.animate());
    }
    
    // Calculate ground height at any x position (DOWNHILL - negative slope)
    getGroundHeight(x) {
        return -x * Math.tan(this.compass.gamma); // NEGATIVE for downhill
    }
    
    draw() {
        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Get robot positions
        const positions = this.compass.getFootPositions();
        
        // Draw ground with bounds
        this.drawGroundWithBounds();
        
        // Draw start and finish lines
        this.drawBoundaryLines();
        
        // Draw robot only if within bounds
        if (positions.stance_foot.x >= this.minX && positions.stance_foot.x <= this.maxX) {
            // Calculate correct foot positions on sloped ground (DOWNHILL)
            const stanceGroundY = this.getGroundHeight(positions.stance_foot.x);
            const correctedStanceFoot = {
                x: positions.stance_foot.x,
                y: stanceGroundY
            };
            
            const correctedHip = {
                x: correctedStanceFoot.x + this.compass.a * Math.sin(this.compass.state[0]),
                y: stanceGroundY + this.compass.a * Math.cos(this.compass.state[0])
            };
            
            const correctedSwingFoot = {
                x: correctedHip.x + this.compass.a * Math.sin(this.compass.state[1]),
                y: correctedHip.y - this.compass.a * Math.cos(this.compass.state[1])
            };
            
            // Transform to screen coordinates
            const stanceFoot = this.worldToScreen(correctedStanceFoot);
            const hip = this.worldToScreen(correctedHip);
            const swingFoot = this.worldToScreen(correctedSwingFoot);
            
            // Stance leg (blue)
            this.ctx.strokeStyle = '#2196F3';
            this.ctx.lineWidth = 4;
            this.ctx.beginPath();
            this.ctx.moveTo(stanceFoot.x, stanceFoot.y);
            this.ctx.lineTo(hip.x, hip.y);
            this.ctx.stroke();
            
            // Swing leg (red)
            this.ctx.strokeStyle = '#FF5722';
            this.ctx.beginPath();
            this.ctx.moveTo(hip.x, hip.y);
            this.ctx.lineTo(swingFoot.x, swingFoot.y);
            this.ctx.stroke();
            
            // Draw joints
            this.drawCircle(stanceFoot, 6, '#4CAF50');
            this.drawCircle(hip, 8, '#9C27B0');
            this.drawCircle(swingFoot, 6, '#F44336');
        }
        
        // Draw state info
        this.ctx.fillStyle = '#000';
        this.ctx.font = '14px Arial';
        this.ctx.fillText(`Time: ${this.compass.time.toFixed(2)}s`, 10, 30);
        this.ctx.fillText(`Steps: ${this.compass.stepCount}`, 10, 50);
        this.ctx.fillText(`Distance: ${this.compass.forwardPosition.toFixed(2)}m / ${this.maxX}m`, 10, 70);
        this.ctx.fillText(`θ₁: ${this.compass.state[0].toFixed(3)} rad`, 10, 90);
        this.ctx.fillText(`θ₂: ${this.compass.state[1].toFixed(3)} rad`, 10, 110);
        this.ctx.fillText(`Slope: ${this.compass.gamma.toFixed(3)} rad (downhill)`, 10, 130);
        
        // Show completion status
        if (positions.stance_foot.x >= this.maxX) {
            this.ctx.fillStyle = '#4CAF50';
            this.ctx.font = 'bold 18px Arial';
            this.ctx.fillText('SIMULATION COMPLETE!', 10, 160);
            const avgSpeed = (this.compass.forwardPosition / this.compass.time).toFixed(2);
            this.ctx.fillText(`Average Speed: ${avgSpeed} m/s`, 10, 185);
        } else if (this.compass.isCollision) {
            this.ctx.fillStyle = '#FF0000';
            this.ctx.font = 'bold 16px Arial';
            this.ctx.fillText('STEP!', 10, 155);
        }
        
        // Show speed indicator
        const speed = this.compass.stepCount > 0 ? 
            (this.compass.forwardPosition / this.compass.time).toFixed(2) : '0.00';
        this.ctx.fillStyle = '#000';
        this.ctx.font = '14px Arial';
        this.ctx.fillText(`Speed: ${speed} m/s`, 10, 205);
        
        // Progress bar - positioned within simulation area
        this.drawProgressBar();
    }
    
    drawCircle(pos, radius, color) {
        this.ctx.fillStyle = color;
        this.ctx.beginPath();
        this.ctx.arc(pos.x, pos.y, radius, 0, 2 * Math.PI);
        this.ctx.fill();
    }
    
    // Fixed coordinate transformation (no camera movement)
    worldToScreen(worldPos) {
        return {
            x: this.centerX + worldPos.x * this.scale,
            y: this.centerY - worldPos.y * this.scale
        };
    }
    
    // Draw ground with visible bounds (DOWNHILL SLOPE)
    drawGroundWithBounds() {
        this.ctx.strokeStyle = '#8B4513';
        this.ctx.lineWidth = 3;
        this.ctx.beginPath();
        
        // Draw ground line with DOWNHILL slope across entire simulation area
        const startScreen = this.worldToScreen({x: this.minX, y: this.getGroundHeight(this.minX)});
        const endScreen = this.worldToScreen({x: this.maxX, y: this.getGroundHeight(this.maxX)});
        
        this.ctx.moveTo(startScreen.x, startScreen.y);
        this.ctx.lineTo(endScreen.x, endScreen.y);
        this.ctx.stroke();
        
        // Draw distance markers
        this.ctx.strokeStyle = '#666';
        this.ctx.fillStyle = '#666';
        this.ctx.font = '10px Arial';
        this.ctx.lineWidth = 1;
        
        // For 5m distance, mark every meter
        for (let x = this.minX; x <= this.maxX; x += 1) {
            const markerScreen = this.worldToScreen({x: x, y: this.getGroundHeight(x)});
            
            // Only draw markers that are visible
            if (markerScreen.x >= 0 && markerScreen.x <= this.canvas.width) {
                this.ctx.beginPath();
                this.ctx.moveTo(markerScreen.x, markerScreen.y - 5);
                this.ctx.lineTo(markerScreen.x, markerScreen.y + 5);
                this.ctx.stroke();
                
                this.ctx.fillText(`${x}m`, markerScreen.x - 8, markerScreen.y + 20);
            }
        }
    }
    
    // Draw start and finish boundary lines
    drawBoundaryLines() {
        // Start line (green) - higher up
        const startScreen = this.worldToScreen({x: this.minX, y: this.getGroundHeight(this.minX)});
        
        this.ctx.strokeStyle = '#4CAF50';
        this.ctx.lineWidth = 3;
        this.ctx.setLineDash([5, 5]);
        this.ctx.beginPath();
        this.ctx.moveTo(startScreen.x, startScreen.y - 100);
        this.ctx.lineTo(startScreen.x, startScreen.y + 20);
        this.ctx.stroke();
        this.ctx.setLineDash([]);
        
        this.ctx.fillStyle = '#4CAF50';
        this.ctx.font = 'bold 12px Arial';
        this.ctx.fillText('START', startScreen.x - 20, startScreen.y - 110);
        this.ctx.fillText('(High)', startScreen.x - 18, startScreen.y - 95);
        
        // Finish line (red) - lower down
        const endScreen = this.worldToScreen({x: this.maxX, y: this.getGroundHeight(this.maxX)});
        
        this.ctx.strokeStyle = '#f44336';
        this.ctx.lineWidth = 3;
        this.ctx.setLineDash([5, 5]);
        this.ctx.beginPath();
        this.ctx.moveTo(endScreen.x, endScreen.y - 100);
        this.ctx.lineTo(endScreen.x, endScreen.y + 20);
        this.ctx.stroke();
        this.ctx.setLineDash([]);
        
        this.ctx.fillStyle = '#f44336';
        this.ctx.font = 'bold 12px Arial';
        this.ctx.fillText('FINISH', endScreen.x - 25, endScreen.y - 110);
        this.ctx.fillText('(Low)', endScreen.x - 18, endScreen.y - 95);
    }
    
    // Draw progress bar within simulation area
    drawProgressBar() {
        const barWidth = 200; // Reduced width to fit better
        const barHeight = 20;
        
        // Position progress bar within the simulation path
        const simulationEndX = this.worldToScreen({x: this.maxX, y: 0}).x;
        const barX = Math.min(simulationEndX - barWidth - 10, this.canvas.width - barWidth - 20);
        const barY = 50; // Fixed position from top
        
        // Background
        this.ctx.fillStyle = '#e0e0e0';
        this.ctx.fillRect(barX, barY, barWidth, barHeight);
        
        // Progress
        const progress = Math.min(this.compass.forwardPosition / this.maxX, 1.0);
        this.ctx.fillStyle = '#4CAF50';
        this.ctx.fillRect(barX, barY, barWidth * progress, barHeight);
        
        // Border
        this.ctx.strokeStyle = '#333';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(barX, barY, barWidth, barHeight);
        
        // Progress text
        this.ctx.fillStyle = '#000';
        this.ctx.font = '12px Arial';
        this.ctx.fillText(`Progress: ${(progress * 100).toFixed(1)}%`, barX, barY - 5);
    }
    
    drawGraphs() {
        if (this.angleHistory.length < 2) return;
        
        // Clear graph canvas
        this.graphCtx.clearRect(0, 0, this.graphCanvas.width, this.graphCanvas.height);
        
        // Draw axes
        this.graphCtx.strokeStyle = '#000';
        this.graphCtx.lineWidth = 1;
        this.graphCtx.beginPath();
        this.graphCtx.moveTo(50, 10);
        this.graphCtx.lineTo(50, this.graphCanvas.height - 30);
        this.graphCtx.lineTo(this.graphCanvas.width - 10, this.graphCanvas.height - 30);
        this.graphCtx.stroke();
        
        // Draw angle plots
        this.plotAngles();
        
        // Draw labels
        this.graphCtx.fillStyle = '#000';
        this.graphCtx.font = '12px Arial';
        this.graphCtx.fillText('θ (rad)', 10, this.graphCanvas.height / 2);
        this.graphCtx.fillText('Time', this.graphCanvas.width / 2 - 20, this.graphCanvas.height - 5);
        
        // Draw legend
        this.graphCtx.fillStyle = '#2196F3';
        this.graphCtx.fillText('θ₁ (stance)', this.graphCanvas.width - 100, 25);
        this.graphCtx.fillStyle = '#FF5722';
        this.graphCtx.fillText('θ₂ (swing)', this.graphCanvas.width - 100, 45);
    }
    
    plotAngles() {
        const width = this.graphCanvas.width - 70;
        const height = this.graphCanvas.height - 50;
        const offsetX = 50;
        const offsetY = 10;
        
        if (this.angleHistory.length < 2) return;
        
        // Find min/max for scaling
        let minAngle = Math.min(...this.angleHistory.flat());
        let maxAngle = Math.max(...this.angleHistory.flat());
        const range = maxAngle - minAngle || 1;
        
        // Plot stance angle (blue)
        this.graphCtx.strokeStyle = '#2196F3';
        this.graphCtx.lineWidth = 2;
        this.graphCtx.beginPath();
        for (let i = 0; i < this.angleHistory.length; i++) {
            const x = offsetX + (i / (this.angleHistory.length - 1)) * width;
            const y = offsetY + height - ((this.angleHistory[i][0] - minAngle) / range) * height;
            if (i === 0) this.graphCtx.moveTo(x, y);
            else this.graphCtx.lineTo(x, y);
        }
        this.graphCtx.stroke();
        
        // Plot swing angle (red)
        this.graphCtx.strokeStyle = '#FF5722';
        this.graphCtx.lineWidth = 2;
        this.graphCtx.beginPath();
        for (let i = 0; i < this.angleHistory.length; i++) {
            const x = offsetX + (i / (this.angleHistory.length - 1)) * width;
            const y = offsetY + height - ((this.angleHistory[i][1] - minAngle) / range) * height;
            if (i === 0) this.graphCtx.moveTo(x, y);
            else this.graphCtx.lineTo(x, y);
        }
        this.graphCtx.stroke();
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new CompassGaitApp();
});
