class CubeEntity extends EntityBase {
    static fileName = "cubeMesh";
    static rootName = "Cube_r1";

    static onload(){
        this.instance.scale = glMatrix.vec3.fromValues(0.6,0.6,0.6);
    }
}