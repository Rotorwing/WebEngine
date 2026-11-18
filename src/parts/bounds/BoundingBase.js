class BoundingBase {
    constructor(){
        // this._worldMatrix = glMatrix.mat4.create();
        this._parent = null;
    }
    static Plane(position, normal){
        return {position:position, normal: glMatrix.vec3.normalize(glMatrix.vec3.create(), normal)};
    }

    get parent() {
        return this._parent;
    }

    set parent(value) {
        this._parent = value;
    }

    getWorldMatrix() {
        if(this.parent){
            return this.parent.getWorldMatrix();
        }
        return glMatrix.mat4.create();
    }

    getVerts(){
        return [];
    }

    getVertsWorld(){
        if(!this.parent){
            this.getVerts();
        }
        const transform = this.getWorldMatrix();
        // const box2TransformInverse = glMatrix.mat4.invert(box2Transform);
        const verts = this.getVerts();

        const vertsWorld = [];

        for(let i = 0; i < verts.length; i++){
            const vert = vert[i];
            const vertTransformed = glMatrix.vec3.transformMat4(vert, vertTransformed, transform);
            vertsWorld.push(vertTransformed);
        }

        return vertsWorld;
    }

    clone(){
        throw new Error("missing override");
    }
}