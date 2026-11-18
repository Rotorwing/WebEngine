class BoundingIntersections {
    static boxBoxFastIntersection(box1, box2){
        const box1Transform = box1.getWorldMatrix();
        const box2Transform = box2.getWorldMatrix();
        
        const box1VertsWorld = box1.getVertsWorld();
        const box2VertsWorld = box2.getVertsWorld();

        const AABBBox1 = BoundingBox.boundVerts(box1VertsWorld);
        const AABBBox2 = BoundingBox.boundVerts(box2VertsWorld);

        return BoundingBox.AABB(AABBBox1, AABBBox2);
        
    }

    static AABBIntersection(box1, box2){
        if(box1.min[0] > box2.max[0] ||
            box1.max[0] < box2.min[0] ||
            box1.min[1] > box2.max[1] ||
            box1.max[1] < box2.min[1] ||
            box1.min[2] > box2.max[2] ||
            box1.max[2] < box2.min[2]){
            return false;
        }
        return true;
    }

    static boxFrustumIntersection(box, frustum){
        const boundingSphere = BoundingSphere.fromBoundsWorld(box);
        return BoundingIntersections.sphereFrustumIntersection(boundingSphere, frustum);
    

        // ;TODO: actually use boxes.
        const frustumTransform  = box2.getWorldMatrix();
        const frustumTransformInverse = glMatrix.mat4.invert(frustumTransform);
        const boxVertsWorld = box.getVertsWorld();
        const boxVertsLocal = [];
        for(let i = 0; i < boxVertsWorld.length; i++){
            const vert = vert[i];
            boxVertsLocal.push(glMatrix.vec3.transformMat4(glMatrix.vec3.create(), vert, frustumTransformInverse));
        }
        const boxLocal = BoundingBox.boundVerts(boxVertsLocal);
        
    }

    static sphereFrustumIntersection(sphere, frustum){
        const frustumTransform  = frustum.getWorldMatrix();

        const frustumTransformInverse = glMatrix.mat4.create();
        glMatrix.mat4.invert(frustumTransformInverse, frustumTransform);

        const spherePositionWorld = glMatrix.vec3.create();
        glMatrix.vec3.transformMat4(spherePositionWorld, sphere.center, sphere.getWorldMatrix());

        const spherePositionLocal = glMatrix.vec3.create();
        glMatrix.vec3.transformMat4(spherePositionLocal, spherePositionWorld, frustumTransformInverse);

        for(let plane in frustum.planes){
            const dist = BoundingIntersections.pointPlaneDistance(spherePositionLocal, frustum.planes[plane])
            if(!  (dist > -sphere.radius)){
                // console.log("failed:", dist, plane, spherePositionLocal[0], spherePositionLocal[1], spherePositionLocal[2]);
                return false;
            }
        }
        return true
    }

    static FrustumIntersection(bounds, frustum){
        if(bounds instanceof BoundingBox){
            return BoundingIntersections.boundingBoxFrustumIntersection(bounds, frustum);
        } else if(bounds instanceof BoundingSphere){
            return BoundingIntersections.sphereFrustumIntersection(bounds, frustum);
        } else {
            throw new Error("Unsupported bounding type");
        }
    }

    static pointPlaneDistance(point, plane){
        const normal = plane.normal;
        const planeToPoint = glMatrix.vec3.create();
        glMatrix.vec3.subtract(planeToPoint, point, plane.position);
        return glMatrix.vec3.dot(normal, planeToPoint);
    }
} 
