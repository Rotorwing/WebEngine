class Frustum extends BoundingBase {
    constructor(left, right, top, bottom, near, far) {
        super();
        this.planes = {left, right, top, bottom, near, far};
    }

    static fromAngles(minZ, maxZ, angleW, angleH){
        const near = this.Plane(glMatrix.vec3.fromValues(0, 0, -minZ), glMatrix.vec3.fromValues(0,0,-1));
        const far = this.Plane(glMatrix.vec3.fromValues(0, 0, -maxZ), glMatrix.vec3.fromValues(0,0,1));
        const aW = Math.cos(angleW/2);
        const bW = Math.sin(angleW/2);
        const aH = Math.cos(angleH/2);
        const bH = Math.sin(angleH/2);

        const left = this.Plane(glMatrix.vec3.fromValues(0, 0, 0), glMatrix.vec3.fromValues(aW,0,-bW));
        const right = this.Plane(glMatrix.vec3.fromValues(0, 0, 0), glMatrix.vec3.fromValues(-aW,0,-bW));

        const top = this.Plane(glMatrix.vec3.fromValues(0, 0, 0), glMatrix.vec3.fromValues(0, -aH,-bW));
        const bottom = this.Plane(glMatrix.vec3.fromValues(0, 0, 0), glMatrix.vec3.fromValues(0,aH,-bW));

        return new Frustum(left, right, top, bottom, near, far);
    }

    static fromScreen(fov, minZ, maxZ, aspect){
        const angleH = fov * Math.PI / 180;
        const angleW = angleH * aspect;

        return Frustum.fromAngles(minZ, maxZ, angleW, angleH);
    }
}