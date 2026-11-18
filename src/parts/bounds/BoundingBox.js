class BoundingBox extends BoundingBase {
    constructor(min, max) {
        super();
        this.min = min;
        this.max = max;
    }

    getVerts(){
        return [
            glMatrix.vec3.fromValues(this.min[0], this.min[1], this.min[2]),
            glMatrix.vec3.fromValues(this.max[0], this.min[1], this.min[2]),
            glMatrix.vec3.fromValues(this.max[0], this.max[1], this.min[2]),
            glMatrix.vec3.fromValues(this.min[0], this.max[1], this.min[2]),
            glMatrix.vec3.fromValues(this.min[0], this.min[1], this.max[2]),
            glMatrix.vec3.fromValues(this.max[0], this.min[1], this.max[2]),
            glMatrix.vec3.fromValues(this.max[0], this.max[1], this.max[2]),
            glMatrix.vec3.fromValues(this.min[0], this.min[1], this.max[2]),
            glMatrix.vec3.fromValues(this.max[0], this.min[1], this.max[2]),
        ]
    }

    getCenter(){
        return glMatrix.vec3.fromValues(
            (this.min[0] + this.max[0]) / 2,
            (this.min[1] + this.max[1]) / 2,
            (this.min[2] + this.max[2]) / 2
        );
    }

    static boundVerts(verts){
        const min = [Infinity, Infinity, Infinity];
        const max = [-Infinity, -Infinity, -Infinity];

        for(let i = 0; i < verts.length; i++){
            const vert = verts[i];
            for(let j = 0; j < vert.length; j++){
                if(vert[j] < min[j]){
                    min[j] = vert[j];
                }
                if(vert[j] > max[j]){
                    max[j] = vert[j];
                }
            }
        }

        return new BoundingBox(glMatrix.vec3.fromValues(...min), glMatrix.vec3.fromValues(...max));
    }
    
    clone(){
        return new BoundingBox(
            glMatrix.vec3.copy(glMatrix.vec3.create(), this.min),
            glMatrix.vec3.copy(glMatrix.vec3.create(), this.max)
        );
    }
}