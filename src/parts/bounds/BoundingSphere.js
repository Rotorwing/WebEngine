class BoundingSphere extends BoundingBase {
    constructor(center, radius) {
        super();
        this.center = center;
        this.radius = radius;
    }

    static fromBounds(box){
        const center = box.getCenter();
        let radius = 0;
        const boxVerts = box.getVerts();
        for(let i = 0; i < boxVerts.length; i++){
            const vert = boxVerts[i];
            radius = Math.max(radius, glMatrix.vec3.distance(center, vert));
        }
        return new BoundingSphere(center, radius);
    }

    static fromBoundsWorld(box){
        const center = glMatrix.vec3.create();
        let radius = 0;
        const boxVerts = box.getWorldVerts();

        for(let i = 0; i < boxVerts.length; i++){
            const vert = boxVerts[i];
            glMatrix.vec3.add(center, center, vert);
        }
        glMatrix.vec3.scale(center, center, 1/boxVerts.length);

        for(let i = 0; i < boxVerts.length; i++){
            const vert = boxVerts[i];
            radius = Math.max(radius, glMatrix.vec3.distance(center, vert));
        }
        return new BoundingSphere(center, radius);
    }
        // const min = glMatrix.vec3.add(glMatrix.vec3.create(), this.center, glMatrix.vec3.fromValues(this.radius, this.radius, this.radius));
        // const max = glMatrix.vec3.add(glMatrix.vec3.create(), this.center, glMatrix.vec3.fromValues(-this.radius, -this.radius, -this.radius));

        // return new BoundingBox(min, max);
    // }
    
    clone(){
        return new BoundingSphere(
            glMatrix.vec3.copy(glMatrix.vec3.create(), this.center),
            this.radius
        );
    }
}