class HBAOPBlurEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['HBAOPBlurEffectShader']);

        this.renderDescriptor = {
            colorAttachments: [
            { // renderView
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 1.0],
                loadOp: 'load',
                storeOp: 'store',
            }
            ],
            // depthStencilAttachment: {
            //     view: undefined,
            //     depthReadOnly: true,
            //     stencilReadOnly: true,
            // },
        };

        this.inputTexture;
        this.outputTexture;

        // this.params = new Float32Array(2);
        // this.paramsUniform;
    }

    setup(inputTexture, outputTexture){
        const device = this._engine.device;

        this.inputTexture = inputTexture;
        this.outputTexture = outputTexture;

        // this.paramsUniform = new Uniform('HBAO-Blur', device, this.params);
        // this.updateParams();
        const linearSampler = device.createSampler({
            magFilter: 'linear',
            minFilter: 'linear',
            mipmapFilter: 'linear',
        });

        this.bindTextureView(0, inputTexture.view);
        this.bindTextureSampler(1, linearSampler);
        // this.bindUniform(1, this.paramsUniform.buffer);

        this._build();
    }


    setDir(x, y){
        this.params[0] = x;
        this.params[1] = y;
        this.paramsUniform?.writeBuffer(this._engine.device);
    }

    computeWithPass(passEncoder, engine, vertexIndex=0, alterPass=null, callOnRender=true){
        if(callOnRender){
            this.onRender(engine);
        }

        passEncoder.setPipeline(this._shader.pipeline);

        this.setBindGroups(passEncoder); 

        if(alterPass){
            alterPass(passEncoder);
        }
        passEncoder.draw(3, 1, 0, 0);
        passEncoder.draw(3, 1, 0, 1);
    }


    setBindGroups(passEncoder){
        passEncoder.setBindGroup(0, this._bindGroup);
    }

    
    onRender(engine){
        super.onRender(engine);

        this.renderDescriptor.colorAttachments[0].view = this.outputTexture.view;
    }

    onResize(engine){
        this.renderDescriptor.colorAttachments[0].view = this.outputTexture.view;
        this._build();
    }
}